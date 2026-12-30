import importlib.util
import unittest
from collections import defaultdict
from pathlib import Path


path = Path(__file__).resolve().parents[1] / "scripts" / "build-small-groups-snapshot.py"
spec = importlib.util.spec_from_file_location("small_group_snapshot", path)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


def empty_events():
    return defaultdict(lambda: defaultdict(lambda: defaultdict(lambda: defaultdict(set))))


class SmallGroupSnapshotTests(unittest.TestCase):
    def test_same_name_union_uses_last_group_and_keeps_meetings_separate(self):
        events = empty_events()
        module.record(events, "Person A", 0, "小排", 1, 1)
        module.record(events, "Person A", 0, "家聚會出訪", 1, 1)
        module.record(events, "Person A", 0, "家聚會受訪", 2, 2)
        module.record(events, "Person A", 0, "兒童排(兒童)", 2, 2)
        roles = [defaultdict(set) for _ in module.PERIODS]
        roles[0]["Person A", 2].add("兒童")
        groups = module.aggregate(events, roles)["periods"][0]["groups"]
        self.assertEqual(groups[0]["weekly"]["合併"][:2], [1, 1])
        self.assertEqual(groups[0]["weekly"]["三項人次"][:2], [2, 1])
        self.assertEqual(groups[2]["weekly"]["合併"][:2], [1, 1])
        self.assertEqual(groups[1]["weekly"]["合併"][:2], [0, 0])
        self.assertEqual(groups[2]["weekly"]["兒童兩項聯集"][:2], [1, 1])

    def test_ambiguous_role_is_unknown_and_unassigned_is_not_dropped(self):
        events = empty_events()
        module.record(events, "Person B", 1, "小排", 1, 3)
        module.record(events, "Person C", 1, "兒童排(兒童)", 1, None)
        roles = [defaultdict(set) for _ in module.PERIODS]
        roles[1]["Person B", 3].update(("兒童", "大學"))
        groups = module.aggregate(events, roles)["periods"][1]["groups"]
        self.assertEqual(groups[3]["roles"]["小排"]["未註明"][0], 1)
        self.assertEqual(groups[3]["weekly"]["兒童兩項聯集"][0], 0)
        self.assertEqual(groups[0]["weekly"]["小排"][0], 1)

    def test_equal_last_week_chooses_lower_group_and_invalid_attendance_fails(self):
        events = empty_events()
        module.record(events, "Person D", 2, "小排", 52, 4)
        module.record(events, "Person D", 2, "家聚會出訪", 52, 2)
        roles = [defaultdict(set) for _ in module.PERIODS]
        groups = module.aggregate(events, roles)["periods"][2]["groups"]
        self.assertEqual(groups[2]["weekly"]["合併"][-1], 1)
        self.assertEqual(groups[4]["weekly"]["合併"][-1], 0)
        with self.assertRaises(ValueError):
            module.attended([None, "invalid"], [1], Path("synthetic.xlsx"))


if __name__ == "__main__":
    unittest.main()
