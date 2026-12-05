// Single source of truth for the lesson, hints and reference solution.
const array = [3, 8, 12, 17, 23, 31, 38, 42, 56];
const target = 31;

const lesson = [
  'Binary Search finds a value in a SORTED array by repeatedly cutting the search space in half.',
  'Look at the middle element. If it equals the target, you are done. If the target is larger, discard the left half. If it is smaller, discard the right half.',
  'Repeat on the remaining half until you find the target or nothing is left to search.'
];

const problem = 'Explain, step by step, how Binary Search would find 31 in [3, 8, 12, 17, 23, 31, 38, 42, 56]. Say which element you check at each step and what you decide after each comparison.';

const hints = [
  'Hint 1: Binary Search needs a sorted array and always starts with the middle element. Which index is the middle of these 9 elements, and how does that value compare with 31?',
  'Hint 2: After comparing with the middle, you discard one half completely. Keep going with the half that could still contain 31: check its middle, compare again, and repeat.'
];

const solution = {
  steps: [
    'The array is sorted, so Binary Search applies. Start with low = 0 and high = 8.',
    'Middle index = (0 + 8) / 2 = 4, value 23. Since 23 < 31, discard the left half. Now low = 5.',
    'Middle index = (5 + 8) / 2 = 6, value 38. Since 38 > 31, discard the right half. Now high = 5.',
    'Middle index = (5 + 5) / 2 = 5, value 31. This equals the target, so 31 is found at index 5.'
  ],
  summary: 'Three comparisons (23, 38, 31) were enough, because each one removed half of the remaining elements.'
};

const keyIdeas = [
  'The array must be sorted',
  'Check the middle element first',
  'If the target is larger than the middle, discard the left half; if smaller, discard the right half',
  'Repeat on the remaining half until found (or nothing is left)',
  'Applied correctly here: middle 23 -> go right; middle 38 -> go left; middle 31 -> found at index 5'
];

module.exports = {
  array, target, hints, solution, keyIdeas,
  public: { array, target, lesson, problem, maxTurns: 3 }
};
