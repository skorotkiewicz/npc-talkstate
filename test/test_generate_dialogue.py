import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import sys
import tempfile
import threading
import unittest
from contextlib import contextmanager

ROOT = Path(__file__).resolve().parents[1]
EXAMPLE = ROOT / 'examples' / 'authoring'


@contextmanager
def api(handler):
    seen = []

    class Backend(BaseHTTPRequestHandler):
        def do_POST(self):
            body = json.loads(self.rfile.read(int(self.headers['content-length'])))
            seen.append((self.path, body))
            payload = json.dumps(handler(body)).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(payload)

        def log_message(self, *_):
            pass

    with ThreadingHTTPServer(('127.0.0.1', 0), Backend) as server:
        worker = threading.Thread(target=server.serve_forever, kwargs={'poll_interval': 0.02}, daemon=True)
        worker.start()
        try:
            yield f'http://127.0.0.1:{server.server_port}', seen
        finally:
            server.shutdown()
            worker.join()


class GenerateDialogue(unittest.TestCase):
    def run_generator(self, *args):
        return subprocess.run(
            [sys.executable, 'scripts/generate-dialogue.py', str(EXAMPLE / 'innkeeper.brief.json'), *map(str, args)],
            cwd=ROOT, text=True, capture_output=True,
        )

    def examples(self, pack, intent):
        return next(entry['examples'] for entry in pack['intents'] if entry['id'] == intent)

    def test_local_dataset_and_case_check(self):
        result = self.run_generator('--dataset', EXAMPLE / 'innkeeper.dataset.jsonl', '--cases', EXAMPLE / 'innkeeper.cases.json')
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn('5/5 dialogue cases passed', result.stderr)
        pack = json.loads(result.stdout)
        self.assertIn('Could I get a bed for tonight?', self.examples(pack, 'askRoom'))
        self.assertNotIn('Is there a spare bed upstairs?', self.examples(pack, 'askRoom'))
        self.assertIn("What's the name of the village?", pack['reject'])
        self.assertEqual(pack['reactions'][0]['when'], {'path': 'world.roomsLeft', 'gte': 1})

    def test_csv_fields_and_conflicting_normalized_labels(self):
        with tempfile.TemporaryDirectory() as work:
            dataset = Path(work) / 'rows.csv'
            dataset.write_text('utterance,category\nCould I rent a room?,lodging\nCould I rent a room,food\n', encoding='utf-8')
            report = Path(work) / 'report.json'
            result = self.run_generator('--dataset', dataset, '--text-field', 'utterance', '--label-field', 'category', '--report', report)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual([row['status'] for row in json.loads(report.read_text())], ['added', 'conflict'])

    def test_laya_accepts_clear_choices_and_records_abstentions(self):
        decisions = iter([
            ('i0', {'i0': .95, 'i1': .01, 'other': .04}),
            ('i1', {'i0': .02, 'i1': .58, 'other': .40}),
            ('other', {'i0': .01, 'i1': .01, 'other': .98}),
        ])

        def respond(body):
            choice, probabilities = next(decisions)
            return {'answers': {'intent': {'type': 'choice', 'choice': choice, 'probabilities': probabilities,
                                           'answer_confidence': probabilities[choice]}}}

        with api(respond) as (url, seen), tempfile.TemporaryDirectory() as work:
            report = Path(work) / 'report.json'
            result = self.run_generator('--dataset', EXAMPLE / 'innkeeper.dataset.jsonl', '--backend', 'laya', '--url', url + '/v1', '--report', report)
            self.assertEqual(result.returncode, 0, result.stderr)
            pack = json.loads(result.stdout)
            self.assertIn('Is there a spare bed upstairs?', self.examples(pack, 'askRoom'))
            self.assertNotIn('Can you bring me a hot meal?', self.examples(pack, 'askMeal'))
            self.assertEqual(len(seen), 3)
            self.assertTrue(all(path == '/v1/decisions' and body['model'] == 'laya' for path, body in seen))
            self.assertEqual(json.loads(seen[0][1]['state']), {'player_utterance': 'Is there a spare bed upstairs?'})
            self.assertEqual([row['status'] for row in json.loads(report.read_text())[-3:]], ['added', 'low confidence', 'other'])

    def test_openai_drafts_examples_and_checks_variation_slots(self):
        def respond(body):
            request = json.loads(body['messages'][1]['content'])
            if request['intent'] == 'askRoom':
                draft = {'examples': ['I need a place to sleep'], 'variants': {'askRoom.open': [
                    'Rooms free: {{rooms}}.', 'We have room for you.',
                ]}}
            else:
                draft = {'examples': ['Will you serve me lunch?']}
            return {'choices': [{'message': {'content': f'```json\n{json.dumps(draft)}\n```'}}]}

        with api(respond) as (url, seen):
            result = self.run_generator('--backend', 'openai', '--model', 'test-model', '--url', url + '/v1/chat/completions', '--draft-lines', '--dataset', EXAMPLE / 'innkeeper.dataset.jsonl')
        self.assertEqual(result.returncode, 0, result.stderr)
        pack = json.loads(result.stdout)
        self.assertIn('I need a place to sleep', self.examples(pack, 'askRoom'))
        self.assertIn('Rooms free: {{rooms}}.', pack['grammar']['askRoom.open'])
        self.assertNotIn('We have room for you.', pack['grammar']['askRoom.open'])
        self.assertEqual(len(seen), 2)
        self.assertTrue(all(path == '/v1/chat/completions' for path, _ in seen))
        self.assertNotIn('Could I get a bed for tonight?', seen[0][1]['messages'][1]['content'])

    def test_case_failure_does_not_write_output(self):
        with tempfile.TemporaryDirectory() as work:
            cases = Path(work) / 'incorrect.json'
            cases.write_text(json.dumps([{'input': 'Hello', 'expect': {'intent': 'askRoom'}}]), encoding='utf-8')
            output = Path(work) / 'pack.json'
            result = self.run_generator('--cases', cases, '-o', output)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('Talkstate rejected the draft', result.stderr)
            self.assertFalse(output.exists())


if __name__ == '__main__':
    unittest.main()
