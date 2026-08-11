import os
import requests
from flask import Flask, render_template, jsonify, request

app = Flask(__name__, static_folder='static', template_folder='templates')

def get_server_url():
    # 1. Try reading from .env file if it exists
    env_file = os.path.join(os.path.dirname(__file__), '.env')
    server_url = "http://localhost:8000"
    if os.path.exists(env_file):
        try:
            with open(env_file, 'r', encoding='utf-8') as f:
                for line in f:
                    line = line.strip()
                    if line.startswith('SERVER_URL='):
                        server_url = line.split('=', 1)[1].strip().strip('"').strip("'")
        except Exception:
            pass
    # 2. Environment variable overrides .env
    return os.environ.get('SERVER_URL', server_url)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/config')
def config():
    return jsonify({
        'serverUrl': get_server_url()
    })

@app.route('/reset', methods=['POST'])
def proxy_reset():
    server_url = get_server_url()
    try:
        resp = requests.post(f"{server_url}/reset", timeout=30)
        return (resp.text, resp.status_code, [('Content-Type', resp.headers.get('Content-Type', 'application/json'))])
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 3000))
    host = os.environ.get('HOST', '0.0.0.0')
    print(f"Starting WhisperPair Flask UI on http://{host}:{port} (Connecting to server at {get_server_url()})")
    app.run(host=host, port=port, debug=False)
