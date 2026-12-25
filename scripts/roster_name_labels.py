"""Name-field exclusions for the September–December person-level attendance report."""
import re
import unicodedata


_VARIANTS = str.maketrans("访来圣宾亲儿长学对", "訪來聖賓親兒長學對")
_EXPLICIT = re.compile(
    r"訪客|來訪|來客|客人|男客|女客|來賓|訪中華|聖徒|福友|福朋|朋友|福音友|"
    r"福音(?:兒童|幼兒|青少年|少年|家長|對象)"
)
_CODE = r"[0-9一二三四五六七八九十百零兩甲乙丙丁A-Za-z]+"
_LABEL = re.compile(
    rf"^(?:福|訪|客|福音|親友)(?:同學)?[男女]?(?:第?{_CODE}號?)?$|"
    rf"^福音(?:[-_（(]|.*[0-9]$)|"
    r"(?:[(【\[]|[-_/])(?:福音|福|訪|客)(?=$|[)】\]/_-])|"
    r"[(【\[]福音(?:[男女]|對象)"
)


def roster_full_name(raw_name):
    """Use the full source name for matching, before masking it for publication."""
    name = "".join(unicodedata.normalize("NFKC", raw_name).split())
    return re.sub(r"^([\u3400-\u9fff]{2,4})\(中學\)$", r"\1", name)


def reviewed_aliases(cases):
    """Index verified source spellings only at their reviewed roster locations."""
    aliases = {}
    for case in cases:
        if case["status"] in ("pending", "distinct"):
            continue
        if case["status"] not in ("previous", "confirmed"):
            raise ValueError("Unknown identity review status")
        target = roster_full_name(case["full"])
        for form in case["forms"]:
            source = roster_full_name(form["name"])
            if source == target:
                continue
            for group, district in form["sites"]:
                key = (source, group, district)
                if aliases.setdefault(key, target) != target:
                    raise ValueError("Conflicting reviewed roster identities")
    return aliases


def excluded_roster_name(raw_name):
    """Match explicit source labels before identities are merged or names are masked."""
    normalized = unicodedata.normalize("NFKC", raw_name).translate(_VARIANTS)
    name = "".join(normalized.split())
    return bool(_EXPLICIT.search(name) or _LABEL.search(name))
