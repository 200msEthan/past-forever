import math

a = 2988348162058574136915891421498819466320163312926952423791023078876139
b = 2351399303373464486466122544523690094744975233415544072992656881240319
size = b * math.log10(a)  # the full a ** b has about this many digits
print(f"…{pow(a, b, 10 ** 40):040d}  (the end of a whole number with more than 10^{int(math.log10(size))} digits)")
