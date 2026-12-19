"""The commit a dist was built from (build.py writes it to dist/BUILD_COMMIT; ci/glide_ratchet.js reads it).

HEAD's sha, with '-dirty' after it where a tracked file differs from HEAD (an untracked file does not count). None where root is no
git checkout (no git, no commit, or a tree inside another repository that is not that repository's root): then no stamp is written, and
one left by an earlier build is removed, as it would name another build.

    python3 tools/build_stamp.py ROOT DIST_DIR
"""
import pathlib
import subprocess
import sys


def _git(root, *args):
    return subprocess.run(['git', *args], cwd=root, capture_output=True, text=True, check=True).stdout.strip()


def stamp(root):
    root = pathlib.Path(root).resolve()
    try:
        if pathlib.Path(_git(root, 'rev-parse', '--show-toplevel')).resolve() != root:
            return None
        head = _git(root, 'rev-parse', 'HEAD')
        dirty = _git(root, 'status', '--porcelain', '--untracked-files=no')
    except (OSError, subprocess.CalledProcessError):
        return None
    return head + ('-dirty' if dirty else '')


def write(root, dist):
    dist = pathlib.Path(dist)
    dist.mkdir(parents=True, exist_ok=True)
    target = dist / 'BUILD_COMMIT'
    s = stamp(root)
    if s is None:
        target.unlink(missing_ok=True)
    else:
        with open(target, 'w', encoding='utf-8', newline='\n') as f:
            f.write(s + '\n')
    return s


if __name__ == '__main__':
    write(sys.argv[1], sys.argv[2])
