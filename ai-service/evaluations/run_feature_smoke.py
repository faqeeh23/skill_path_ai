"""Run the real configured models against non-user feature fixtures."""
import json
from pathlib import Path
from time import perf_counter
from app.api.proposals import ProposalRequest, review_proposal
from app.api.quizzes import GenerateRequest, generate

def main():
    results = {}
    cases = {
        "proposal": lambda: review_proposal(ProposalRequest(title="Accessible study planner", description="I will create semantic HTML headings and labelled forms to add study tasks. I will use React components and useState to update the task list. I will add separate task and calendar pages with React Router. I will fetch calendar events from a JSON API and show loading and error states.", required_skills=[{"id": 1, "name": "Semantic HTML"}, {"id": 2, "name": "React state"}, {"id": 3, "name": "React Router"}, {"id": 4, "name": "API integration"}])),
        "quiz": lambda: generate(GenerateRequest(skill_id=1, skill_name="Semantic HTML", lesson_context="HTML gives a page meaningful structure. Use the main element for the page's primary content. A nav element groups navigation links. A button triggers an action, whereas an anchor with href navigates to another location. Associate a label with its form input using matching for and id attributes. A heading should describe the content in its section. Use real button elements for keyboard-accessible actions, rather than attaching clicks to a div.")),
    }
    for name, operation in cases.items():
        start = perf_counter()
        try:
            result = operation()
            results[name] = {"status": "passed", "elapsed_seconds": round(perf_counter()-start, 2), "output": result.model_dump() if hasattr(result, "model_dump") else result}
        except Exception as error:
            results[name] = {"status": "failed", "elapsed_seconds": round(perf_counter()-start, 2), "error_type": type(error).__name__}
        print(name, results[name]['status'], flush=True)
    output = Path('evaluations/reports/feature-smoke.json')
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding='utf-8')
    return int(any(r['status'] != 'passed' for r in results.values()))

if __name__ == '__main__':
    raise SystemExit(main())
