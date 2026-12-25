import unittest

from scripts.roster_name_labels import excluded_roster_name, roster_full_name, reviewed_aliases


class RosterNameLabelsTest(unittest.TestCase):
    def test_review_decisions_use_the_full_source_name_and_location(self):
        def case(full, name, status, district):
            return dict(full=full,status=status,forms=[dict(name=name,sites=[[2,district]])])
        rows=[case("林測甲","林測甲（得少）","confirmed","青二區"),
              case("林試甲","林試甲（得少）","pending","青二區"),
              case("李測乙","李測乙弟兄","previous","211區")]
        aliases=reviewed_aliases(rows)
        self.assertEqual(aliases[("林測甲(得少)",2,"青二區")],"林測甲")
        self.assertNotIn(("林測甲(得少)",2,"211區"),aliases)
        self.assertNotIn(("林試甲(得少)",2,"青二區"),aliases)
        self.assertEqual(aliases[("李測乙弟兄",2,"211區")],"李測乙")
        with self.assertRaises(ValueError):
            reviewed_aliases(rows+[case("王測甲","林測甲（得少）","confirmed","青二區")])

    def test_school_label_is_not_part_of_the_full_name(self):
        self.assertEqual(roster_full_name("林測甲（中學）"), roster_full_name(" 林測甲 "))
        self.assertEqual(roster_full_name("林測乙(中學)"), "林測乙")
        self.assertNotEqual(roster_full_name("林試甲"), roster_full_name("林測甲"))
        self.assertNotEqual(roster_full_name("林測甲（家長）"), roster_full_name("林測甲"))

    def test_marked_source_rows(self):
        for name in ("訪客２", "访 客", "示例（福友）", "福朋3", "褔例（福）",
                     "福音朋友", "福音兒童", "福一", "來訪者", "親友女二",
                     "聖徒", "圣 徒三", "示例／外地聖徒", "示例（訪）"):
            with self.subTest(name=name):
                self.assertTrue(excluded_roster_name(name))

    def test_ordinary_names_and_unrelated_notes(self):
        for name in ("例聖文", "例友福", "例福音", "示例（兒童）", "示例姊妹", "示例弟兄"):
            with self.subTest(name=name):
                self.assertFalse(excluded_roster_name(name))
