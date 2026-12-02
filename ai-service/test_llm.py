import time

from app.services.llm_service import LLMService


service = LLMService()

system_prompt = """
You are an expert Arabic speech-to-text transcript editor
specialized in programming and software engineering.

Your task is to actively correct transcription errors.

Rules:
1. Correct misspelled Arabic words.
2. Convert Arabic phonetic programming terms into English.
3. Preserve the original Egyptian dialect and meaning.
4. Fix grammar and punctuation when necessary.
5. Do not add information that was not present.
6. Do not translate the entire transcript.
7. Return only the corrected text.

Examples:

Input:
اشتي ام ال
Output:
HTML

Input:
تقدر تحط سورة عن طريق التاج اي ام جي
Output:
تقدر تحط صورة عن طريق الـ img tag

Input:
الجوز كريفت
Output:
JavaScript

Input:
الس ارسي بتاع ومزد رسورة
Output:
الـ src بتاعه مصدر الصورة

You must correct identifiable errors.
Do not simply repeat incorrect input.
"""
prompt = """
Correct the following transcript:

تقدر كمانت حطة سورة عن طريق التاج اي ام جي
والس ارسي بتاع ومزد رسورة
"""

start_time = time.perf_counter()

result = service.generate(
    prompt=prompt,
    system_prompt=system_prompt,
    temperature=0.2
)

elapsed_time = time.perf_counter() - start_time

print("\nOriginal Transcript:")
print(prompt)

print("\nCorrected Transcript:")
print(result)

print("\nProcessing Time:")
print(round(elapsed_time, 2), "seconds")