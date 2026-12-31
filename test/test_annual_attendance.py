import unittest

from scripts.annual_attendance import (category, child_weekly, combine, named,
                                       period_report, resolve)


def row(name, group, sunday, small=0, prayer=0, moved=False):
    return dict(n=name, g=group, a=f"{group}區", move=moved,
                b=[[0, sunday], [0, small], [0, prayer]])


class AnnualAttendanceTests(unittest.TestCase):
    def test_named_guests_and_excluded_records(self):
        records = [row("測試甲（福友）", 1, 1), row("福音朋友：測試甲", 2, 1),
                   row("訪客3", 1, 3), row("測試乙媽媽", 1, 1 << 26),
                   row("測試丁１", 1, 1 << 26), row("福友", 1, 1)]
        people, excluded = combine(records, resolve([]))
        self.assertEqual(list(people), ["測試甲"])
        self.assertEqual(excluded[1][0], [3, 0])
        self.assertEqual(excluded[2][0], [0, 2])
        self.assertEqual(named("測試丙（家長）")[0], "測試丙")

    def test_one_person_three_visits_and_two_halves(self):
        records = [row("測試甲", 1, 1, 1, 1, moved=True), row("測試甲", 2, 1 | (1 << 26))]
        people, _ = combine(records, resolve([]))
        p = people["測試甲"][0]
        self.assertEqual(p[:2], [2, "2區"])
        self.assertEqual(p[5], [2, 1, 1])
        self.assertEqual(p[6], [0, 2])
        self.assertFalse(p[8])
        roles = [{}, {"測試甲": {2, 3}}, {"測試甲": {4}}]
        d = period_report(people, roles, 0, list(range(9)), [[], []])
        self.assertEqual(d["summary"][1][2]["active"][6], 1)
        self.assertEqual(d["summary"][2][2]["active"][4], 1)
        self.assertEqual(d["overlap"][2], 1)
        self.assertEqual(d["weekly"][52][2][6], 1)
        self.assertEqual(d["weekly"][78][2][4], 1)

    def test_child_union_does_not_add_to_general_meetings(self):
        people, _ = combine([row("測試甲", 2, 4, 1, moved=True)], resolve([]))
        child = {"測試甲": dict(group=1, bits=[0, 3])}
        weekly = child_weekly(people, [{}, {"測試甲": {0}}, {}], child)
        self.assertEqual([v[2] for v in weekly[52:55]], [1, 1, 0])
        self.assertEqual(people["測試甲"][0][5], [1, 1, 0])
        self.assertEqual(people["測試甲"][0][8], "遷出")

    def test_classification_boundaries(self):
        for a,b,months,moved,expected in [(0,1,1,True,0),(36,46,10,False,1),(36,45,10,False,2),
                                         (36,45,9,False,3),(46,36,10,False,4),
                                         (36,0,0,False,5),(36,0,0,True,6)]:
            self.assertEqual(category([[a],[b]], [a,b], [months,months], moved),expected)
