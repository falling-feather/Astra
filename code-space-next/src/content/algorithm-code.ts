import type { AlgorithmId } from '../types.ts';
export const algorithmCodeLanguages = ['python', 'c', 'javascript'] as const;
type AlgorithmCodeLanguage = (typeof algorithmCodeLanguages)[number];

// Original runnable examples. They mirror the concrete variants used by the
// visualizer: adjacent-swap insertion, iterative merge, inclusive binary search.
const cBodies: Record<AlgorithmId, string> = {
  bubble: `void solve(int a[], int n) {
    for (int end = n - 1; end > 0; end--) {
        int moved = 0;
        for (int j = 0; j < end; j++) {
            if (a[j] > a[j + 1]) {
                int t = a[j]; a[j] = a[j + 1]; a[j + 1] = t;
                moved = 1;
            }
        }
        if (!moved) break;
    }
}`,
  selection: `void solve(int a[], int n) {
    for (int i = 0; i < n - 1; i++) {
        int best = i;
        for (int j = i + 1; j < n; j++) {
            if (a[j] < a[best]) best = j;
        }
        if (best != i) {
            int t = a[i]; a[i] = a[best]; a[best] = t;
        }
    }
}`,
  insertion: `void solve(int a[], int n) {
    for (int i = 1; i < n; i++) {
        int j = i;
        while (j > 0 && a[j - 1] > a[j]) {
            int t = a[j - 1]; a[j - 1] = a[j]; a[j] = t;
            j--;
        }
    }
}`,
  merge: `void solve(int a[], int n, int buffer[]) {
    for (int width = 1; width < n; width *= 2) {
        for (int lo = 0; lo + width < n; lo += 2 * width) {
            int mid = lo + width;
            int hi = lo + 2 * width;
            if (hi > n) hi = n;
            int left = lo, right = mid, k = lo;
            while (left < mid && right < hi) {
                if (a[left] <= a[right]) buffer[k++] = a[left++];
                else buffer[k++] = a[right++];
            }
            while (left < mid) buffer[k++] = a[left++];
            while (right < hi) buffer[k++] = a[right++];
            for (int i = lo; i < hi; i++) a[i] = buffer[i];
        }
    }
}`,
  linear: `int solve(int a[], int n, int target) {
    for (int i = 0; i < n; i++) {
        if (a[i] == target) return i;
    }
    return -1;
}`,
  binary: `int solve(int a[], int n, int target) {
    int left = 0, right = n - 1;
    while (left <= right) {
        int mid = left + (right - left) / 2;
        if (a[mid] == target) return mid;
        if (a[mid] < target) left = mid + 1;
        else right = mid - 1;
    }
    return -1;
}`,
};
const pyBodies: Record<AlgorithmId, string> = {
  bubble: `def solve(a):
    for end in range(len(a) - 1, 0, -1):
        moved = False
        for j in range(end):
            if a[j] > a[j + 1]:
                a[j], a[j + 1] = a[j + 1], a[j]
                moved = True
        if not moved:
            break
    return a`,
  selection: `def solve(a):
    for i in range(len(a) - 1):
        best = i
        for j in range(i + 1, len(a)):
            if a[j] < a[best]:
                best = j
        if best != i:
            a[i], a[best] = a[best], a[i]
    return a`,
  insertion: `def solve(a):
    for i in range(1, len(a)):
        j = i
        while j > 0 and a[j - 1] > a[j]:
            a[j - 1], a[j] = a[j], a[j - 1]
            j -= 1
    return a`,
  merge: `def solve(a):
    n = len(a)
    buffer = [0] * n
    width = 1
    while width < n:
        for lo in range(0, n - width, 2 * width):
            mid, hi = lo + width, min(lo + 2 * width, n)
            left, right, k = lo, mid, lo
            while left < mid and right < hi:
                if a[left] <= a[right]:
                    buffer[k] = a[left]
                    left += 1
                else:
                    buffer[k] = a[right]
                    right += 1
                k += 1
            while left < mid:
                buffer[k] = a[left]
                left, k = left + 1, k + 1
            while right < hi:
                buffer[k] = a[right]
                right, k = right + 1, k + 1
            for i in range(lo, hi):
                a[i] = buffer[i]
        width *= 2
    return a`,
  linear: `def solve(a, target):
    for i in range(len(a)):
        if a[i] == target:
            return i
    return -1`,
  binary: `def solve(a, target):
    left, right = 0, len(a) - 1
    while left <= right:
        mid = left + (right - left) // 2
        if a[mid] == target:
            return mid
        if a[mid] < target:
            left = mid + 1
        else:
            right = mid - 1
    return -1`,
};
const jsBodies: Record<AlgorithmId, string> = {
  bubble: `function solve(a) {
  for (var end = a.length - 1; end > 0; end--) {
    var moved = false;
    for (var j = 0; j < end; j++) {
      if (a[j] > a[j + 1]) {
        var t = a[j]; a[j] = a[j + 1]; a[j + 1] = t;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return a;
}`,
  selection: `function solve(a) {
  for (var i = 0; i < a.length - 1; i++) {
    var best = i;
    for (var j = i + 1; j < a.length; j++) {
      if (a[j] < a[best]) best = j;
    }
    if (best !== i) {
      var t = a[i]; a[i] = a[best]; a[best] = t;
    }
  }
  return a;
}`,
  insertion: `function solve(a) {
  for (var i = 1; i < a.length; i++) {
    var j = i;
    while (j > 0 && a[j - 1] > a[j]) {
      var t = a[j - 1]; a[j - 1] = a[j]; a[j] = t;
      j--;
    }
  }
  return a;
}`,
  merge: `function solve(a) {
  var n = a.length, buffer = new Array(n);
  for (var width = 1; width < n; width *= 2) {
    for (var lo = 0; lo + width < n; lo += 2 * width) {
      var mid = lo + width, hi = Math.min(lo + 2 * width, n);
      var left = lo, right = mid, k = lo;
      while (left < mid && right < hi) {
        if (a[left] <= a[right]) buffer[k++] = a[left++];
        else buffer[k++] = a[right++];
      }
      while (left < mid) buffer[k++] = a[left++];
      while (right < hi) buffer[k++] = a[right++];
      for (var i = lo; i < hi; i++) a[i] = buffer[i];
    }
  }
  return a;
}`,
  linear: `function solve(a, target) {
  for (var i = 0; i < a.length; i++) {
    if (a[i] === target) return i;
  }
  return -1;
}`,
  binary: `function solve(a, target) {
  var left = 0, right = a.length - 1;
  while (left <= right) {
    var mid = left + Math.floor((right - left) / 2);
    if (a[mid] === target) return mid;
    if (a[mid] < target) left = mid + 1;
    else right = mid - 1;
  }
  return -1;
}`,
};

export function algorithmCode(
  id: AlgorithmId,
  language: AlgorithmCodeLanguage,
  values: number[],
  target: number
) {
  const search = id === 'linear' || id === 'binary';
  const data = values.join(', ');
  if (language === 'python')
    return `${pyBodies[id]}\n\nvalues = [${data}]\n${search ? `print(solve(values, ${target}))` : 'print(" ".join(str(v) for v in solve(values)))'}\n`;
  if (language === 'javascript')
    return `${jsBodies[id]}\n\nvar values = [${data}];\nconsole.log(${search ? `solve(values, ${target})` : 'solve(values).join(" ")'});\n`;
  return `#include <stdio.h>\n\n${cBodies[id]}\n\nint main(void) {\n    int a[${values.length}] = {${data}};\n    int n = ${values.length};\n${search ? `    printf("%d\\n", solve(a, n, ${target}));` : `${id === 'merge' ? `    int buffer[${values.length}];\n    solve(a, n, buffer);` : '    solve(a, n);'}\n    for (int i = 0; i < n; i++) {\n        if (i > 0) printf(" ");\n        printf("%d", a[i]);\n    }\n    printf("\\n");`}\n    return 0;\n}\n`;
}
