#!/usr/bin/env python3
"""Dry checks: A/D/S loads exist, no retired skill, D loads less than S."""
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import run_loop

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
RETIRED = ("debug-failure", "implement-feature", "write-tests", "plan-tasks",
           "explore-repo", "review-code", "ship-pr", "api-design",
           "security-review")

class Conditions(unittest.TestCase):
    def test_loads_and_order(self):
        words = {}
        for cond in ("A", "D", "S"):
            system, loaded, n = run_loop.build_system(REPO, cond, 12)
            words[cond] = n
            for name in RETIRED:
                self.assertNotIn(name, system)
        self.assertLess(words["A"], words["D"])
        self.assertLess(words["D"], words["S"])

    def test_accessed_words_observed_not_declared(self):
        accessed = {}
        run_loop.record_access(accessed, "read_file", {"path": "a.py"}, "one two three")
        run_loop.record_access(accessed, "read_file", {"path": "a.py"}, "one two")
        run_loop.record_access(accessed, "list_files", {}, "a.py b.py")
        self.assertEqual(accessed, {"a.py": {"reads": 2, "words": 5}})
        self.assertEqual(run_loop.accessed_words(accessed), 5)

    def test_listing_is_current_eight(self):
        listing = run_loop.skill_listing(REPO)
        self.assertEqual(len(listing.splitlines()), 8)

if __name__ == "__main__":
    unittest.main()
