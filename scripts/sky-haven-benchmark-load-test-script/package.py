"""Build a source-only download without accounts, raw results or private plans."""
from pathlib import Path
import zipfile

here = Path(__file__).resolve().parent
root = here.parents[1]
target = root / 'output/Sky_Haven_Concurrent_Benchmark_Script.zip'
target.parent.mkdir(exist_ok=True)
allowed = {'.py', '.js', '.cjs', '.ts', '.md'}
with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as archive:
    for source in sorted(here.rglob('*')):
        relative = source.relative_to(here)
        if not source.is_file() or 'results' in relative.parts or '__pycache__' in relative.parts:
            continue
        if source.name.endswith(('.local.json', '.seed-manifest.json', '.private.json')):
            continue
        if source.suffix in allowed or source.name in {'.gitignore', 'config.example.json', 'api-inventory.json', 'scenario-templates.json'}:
            archive.write(source, 'scripts/benchmark/' + relative.as_posix())
print(target)
