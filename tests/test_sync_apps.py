import base64
import json
import os
import unittest
from unittest.mock import patch
from tools import sync_apps as sync
from urllib.parse import parse_qs, urlsplit
from tools.setup_google import authorization_url, parse_response


class SyncTest(unittest.TestCase):
    def test_login_url(self):
        url = authorization_url('sample.apps.googleusercontent.com', 'http://127.0.0.1:51000/', 'abc', 'test')
        self.assertFalse(any(ch.isspace() for ch in url))
        self.assertIn('%20', url)
        params = parse_qs(urlsplit(url).query)
        self.assertEqual(params['scope'][0].split(), [
            'https://www.googleapis.com/auth/script.projects',
            'https://www.googleapis.com/auth/script.deployments',
            'https://www.googleapis.com/auth/script.webapp.deploy'])
        self.assertEqual(params['code_challenge_method'], ['S256'])
        self.assertNotIn('client_secret', params)

    def test_oauth(self):
        uri = 'http://127.0.0.1:51000/'
        self.assertEqual(parse_response(uri+'?code=sample&state=abc', uri, 'abc'), 'sample')
        for response in (uri+'?code=x&state=wrong', 'https://example.com/?code=x&state=abc'):
            with self.assertRaises(SystemExit):
                parse_response(response, uri, 'abc')

    @patch('builtins.print')
    def test_sync(self, _print):
        for repo, (name, path, _) in sync.PROJECTS.items():
            sid = 'a'*40
            old = 'function doGet() {}'
            new = old + '\n// update'
            original = [dict(name=name, type='SERVER_JS', source=old),
                        dict(name='appsscript', type='JSON', source='{}'),
                        dict(name='other', type='SERVER_JS', source='// private')]
            files = sync.clean(original)
            versions = {1: sync.clean(files)}
            config = dict(scriptId=sid, versionNumber=1)
            writes = []
            stale = [True]

            def api(url, method, body, token):
                if method != 'GET':
                    writes.append(method)
                if '/deployments/' in url:
                    if body:
                        config.update(body['deploymentConfig'])
                    elif config['versionNumber'] == 2 and stale:
                        stale.pop()
                        return dict(deploymentConfig=dict(config, versionNumber=1))
                    return dict(deploymentConfig=config.copy())
                if 'versionNumber=' in url:
                    return dict(files=versions[int(url.split('=')[-1])])
                if url.endswith('/versions'):
                    versions[2] = sync.clean(files)
                    return dict(versionNumber=2)
                if body:
                    files[:] = body['files']
                return dict(files=sync.clean(files))

            with patch.object(sync,'request',api), patch.object(sync,'sources',return_value=(new,old)):
                job = sync.plan(repo,sid,'test')
                self.assertFalse(writes)
                files[0]['source'] += 'custom'
                with self.assertRaises(sync.Stop):
                    job()
                with self.assertRaises(sync.Stop):
                    sync.plan(repo,sid,'test')
                files[:] = sync.clean(original)
                files[2]['source'] += 'draft'
                with self.assertRaises(sync.Stop):
                    sync.plan(repo,sid,'test')
                files[:] = sync.clean(original)
                with patch.object(sync.time, 'sleep') as wait:
                    sync.plan(repo,sid,'test')()
                    wait.assert_called_once_with(2)
                self.assertEqual(versions[1],original)
                self.assertEqual(files[1:],original[1:])
                self.assertEqual(files[0]['source'],new)
                self.assertEqual(config['versionNumber'],2)
                self.assertIsNone(sync.plan(repo,sid,'test'))
                self.assertEqual(writes,['PUT','POST','PUT'])

    def test_check_default(self):
        settings = dict(client_id='test', client_secret='test', refresh_token='test', CLBX='test', TONGHOPX='test')
        value = base64.b64encode(json.dumps(settings).encode()).decode()
        with patch.dict(os.environ, {'PQQ_GOOGLE':value},clear=True), patch.object(sync,'request',return_value={'access_token':'test'}), patch.object(sync,'plan') as plan:
            sync.main()
            self.assertEqual(plan.call_count,2)
            plan.return_value.assert_not_called()
