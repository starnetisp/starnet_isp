import sys
import os
import importlib.util

backend_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'backend')
sys.path.insert(0, backend_path)

spec = importlib.util.spec_from_file_location(
    "backend_main",
    os.path.join(backend_path, "main.py")
)
module = importlib.util.module_from_spec(spec)
sys.modules["backend_main"] = module
spec.loader.exec_module(module)

app = module.app
