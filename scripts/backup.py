"""Offline content backup only. Stop the server and CLI writers before use."""
import argparse, hashlib, json, pathlib, shutil, tempfile, os

def inventory(root):
    result={}
    for p in sorted(root.rglob('*')):
        if p.is_symlink(): raise ValueError('Symlinks forbidden')
        if p.is_dir(): continue
        if not p.is_file() or p.suffix!='.json': raise ValueError('Only content JSON files allowed')
        result[p.relative_to(root).as_posix()]=hashlib.sha256(p.read_bytes()).hexdigest()
    return result

def transfer(source, target, restore=False):
    source=pathlib.Path(source).resolve(); target=pathlib.Path(target).absolute()
    if target.exists() or target.is_symlink(): raise ValueError('Destination must not exist')
    if not source.is_dir() or source in target.resolve().parents: raise ValueError('Invalid source or destination')
    if restore:
        expected=json.loads((source/'manifest.json').read_text())
        source=source/'content'
    else: expected=inventory(source)
    if not expected or inventory(source)!=expected: raise ValueError('Manifest mismatch')
    with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
        stage=pathlib.Path(tmp)/'stage'; stage.mkdir()
        payload=stage if restore else stage/'content'
        shutil.copytree(source,payload,dirs_exist_ok=True)
        if inventory(payload)!=expected or inventory(source)!=expected: raise ValueError('Content changed during copy')
        if not restore: (stage/'manifest.json').write_text(json.dumps(expected,sort_keys=True,indent=2))
        # Reserve destination exclusively; never overwrite a live directory.
        target.mkdir(mode=0o700)
        try:
            for p in stage.iterdir(): os.rename(p,target/p.name)
        except Exception:
            raise RuntimeError('Incomplete destination; inspect manually') from None
    return len(expected)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action',choices=['backup','restore']); parser.add_argument('source'); parser.add_argument('destination')
    a=parser.parse_args(); print('Verified files:',transfer(a.source,a.destination,a.action=='restore'))
