M = 10 ** 12
for n in range(8):
    print(int("1" * n + "3") ** 2)
# The 10-adic limits: the last 12 digits of 17/9 and 289/81 are a / b mod 10^12.
print(f"…{17 * pow(9, -1, M) % M:012d}  (this is 17/9)")
print(f"…{289 * pow(81, -1, M) % M:012d}  (this is 289/81)")
# The engine's own explanation, checked word for word (the numbers above are the independent part):
print("x: what gets added each step (10 × p) settles to 0, and here a sum settles as soon as its pieces do. "
      "The pieces shrink by a fixed factor each step, so the total is exactly 17/9")
