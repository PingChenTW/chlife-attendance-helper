import unittest

from scripts.roster_name_labels import excluded_roster_name, roster_full_name


class RosterNameLabelsTest(unittest.TestCase):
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
