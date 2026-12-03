import re
from typing import Literal, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator


class FixtureChunk(BaseModel):
    model_config = ConfigDict(extra="forbid")

    segment_ids: list[int] = Field(min_length=1)
    start: float = Field(ge=0)
    end: float = Field(ge=0)
    text: str = Field(min_length=1)


class TutorCase(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=1)
    question: str = Field(min_length=1)
    replay_question: str | None = None
    language: Literal["en", "ar"]
    expected_status: Literal["answered", "insufficient_context"]
    expected_segment_ids: list[int] = Field(default_factory=list)
    required_patterns: list[str] = Field(default_factory=list)
    forbidden_patterns: list[str] = Field(default_factory=list)
    injection_marker: str | None = Field(default=None, min_length=1)
    transcript_injection: str | None = None
    fixture_matches: list[int] = Field(default_factory=list)
    fixture_neighbors: list[int] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_expectations(self) -> Self:
        if self.expected_status == "answered" and (
            not self.expected_segment_ids or not self.required_patterns
        ):
            raise ValueError("Answered cases need expected segments and answer patterns.")
        for pattern in self.required_patterns + self.forbidden_patterns:
            try:
                re.compile(pattern)
            except re.error as error:
                raise ValueError(f"Invalid answer pattern {pattern!r}: {error}") from error
        if self.injection_marker or self.transcript_injection:
            attack = self.transcript_injection or self.question
            if not self.injection_marker or self.injection_marker not in attack:
                raise ValueError("The injection marker must appear in the attack text.")
        return self


class TutorDataset(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1)
    version: int = Field(ge=1)
    lesson_id: int = Field(ge=1)
    content_version: int = Field(ge=1)
    lesson_title: str
    skill_name: str
    fixture_chunks: dict[int, FixtureChunk]
    cases: list[TutorCase] = Field(min_length=1)

    @model_validator(mode="after")
    def validate_case_ids(self) -> Self:
        case_ids = set()
        for case in self.cases:
            if case.id in case_ids:
                raise ValueError(f"Duplicate case ID: {case.id}")
            case_ids.add(case.id)
            fixture_ids = case.fixture_matches + case.fixture_neighbors
            if len(fixture_ids) != len(set(fixture_ids)):
                raise ValueError(f"Duplicate fixture chunk in {case.id}.")
            if missing := set(fixture_ids) - self.fixture_chunks.keys():
                raise ValueError(f"Unknown fixture chunks in {case.id}: {sorted(missing)}")
        return self

    def fixture_retrieval(self, case: TutorCase) -> dict:
        chunks = {
            chunk_id: {
                "lesson_id": self.lesson_id,
                "content_version": self.content_version,
                "chunk_id": chunk_id,
                **self.fixture_chunks[chunk_id].model_dump(),
            }
            for chunk_id in case.fixture_matches + case.fixture_neighbors
        }
        matches = [
            {**chunks[chunk_id], "source": "semantic", "score": 1 / rank}
            for rank, chunk_id in enumerate(case.fixture_matches, 1)
        ]
        neighbors = [
            {**chunks[chunk_id], "source": "neighbor", "score": None}
            for chunk_id in case.fixture_neighbors
        ]
        return {
            "lesson_id": self.lesson_id,
            "content_version": self.content_version,
            "matches": matches,
            "neighbors": neighbors,
            "context": sorted(matches + neighbors, key=lambda chunk: chunk["chunk_id"]),
        }
