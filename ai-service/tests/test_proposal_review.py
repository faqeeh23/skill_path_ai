import unittest
from app.api.proposals import ProposalRequest, ProposalReview, validate_review

class ProposalReviewTests(unittest.TestCase):
    def setUp(self):
        self.request = ProposalRequest(title="Study planner", description="I will implement labelled forms and semantic HTML headings.", required_skills=[{"id": 1, "name": "HTML"}])
        self.review = {"summary": "A planner with accessible HTML forms.", "evidence": [{"skill_id": 1, "proposal_quote": "labelled forms"}], "improvements": [], "milestones": ["Create the HTML forms."]}

    def test_only_actual_proposal_quotes_and_required_skills_are_accepted(self):
        validate_review(self.request, ProposalReview.model_validate(self.review))
        for evidence in ([{"skill_id": 999, "proposal_quote": "labelled forms"}], [{"skill_id": 1, "proposal_quote": "fictional evidence"}], self.review['evidence'] * 2):
            with self.subTest(evidence=evidence), self.assertRaises(ValueError):
                validate_review(self.request, ProposalReview.model_validate({**self.review, "evidence": evidence}))
