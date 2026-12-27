"""Interactive local installer. Run from the extracted release folder."""
import os,sys,subprocess,venv
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
print("SIMORIEL setup • local server")
if not Path('out/index.html').exists():
    sys.exit("Use the compiled release or run npm ci and npm run build first.")
python=Path('.venv/Scripts/python.exe' if os.name=='nt' else '.venv/bin/python')
if not python.exists():
    venv.create('.venv',with_pip=True)
subprocess.check_call([python,'-m','pip','install','-r','requirements.txt'])
print('Open http://127.0.0.1:8765/welcome.html',flush=True)
subprocess.run([python,'-m','uvicorn','server:app','--port','8765'])
