"""Download the source files once and check that they are the ones the tests know."""
import hashlib
import shutil
import urllib.request
import zipfile
from pathlib import Path

from .config import CACHE, SOURCES


def checksum(path: Path) -> str:
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def fetch(key: str) -> Path:
    """The table of a source, downloaded and unpacked when it is not there yet."""
    source = SOURCES[key]
    CACHE.mkdir(parents=True, exist_ok=True)
    archive = CACHE / source["url"].rsplit("/", 1)[1]
    if not archive.exists():
        part = archive.with_suffix(".part")
        print(f"downloading {source['url']}")
        with urllib.request.urlopen(source["url"], timeout=120) as response, part.open("wb") as f:
            shutil.copyfileobj(response, f)
        part.rename(archive)
    found = checksum(archive)
    if found != source["sha256"]:
        raise SystemExit(
            f"{archive.name} is not the file this pipeline was written for.\n"
            f"expected {source['sha256']}\nfound    {found}\n"
            "Delete it to download it again. If the source has published a new release, "
            "check the new figures and then change pipeline/config.py."
        )
    if source["member"] is None:
        return archive
    table = CACHE / source["member"]
    with zipfile.ZipFile(archive) as z:
        if not table.exists() or table.stat().st_size != z.getinfo(source["member"]).file_size:
            with z.open(source["member"]) as src, table.open("wb") as dst:
                shutil.copyfileobj(src, dst)
    return table
