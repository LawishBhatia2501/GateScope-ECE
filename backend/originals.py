"""Ten reproducible EC practice forms. Build prompts and solutions from the same givens."""

from decimal import ROUND_HALF_UP, Decimal
from math import comb, gcd
from random import Random

VOCAB = [
    ("mitigate", "reduce", "record", "intensify", "ignore"),
    ("ambiguous", "open to multiple interpretations", "precise", "irrelevant", "brief"),
    ("resilient", "able to recover", "fragile", "permanent", "wasteful"),
    ("obsolete", "out of date", "recently introduced", "active", "efficient"),
    ("concise", "brief and clear", "uncertain", "detailed and lengthy", "indirect"),
    ("sporadic", "occurring irregularly", "constant", "annual", "predictable"),
    ("corroborate", "support with evidence", "cast doubt on", "obscure", "translate"),
    ("meticulous", "very careful", "hasty", "unreliable", "generous"),
    ("redundant", "unnecessary", "essential", "novel", "scarce"),
    ("inadvertent", "unintentional", "deliberate", "inevitable", "permanent"),
]
GRAMMAR = [
    (
        "Neither of the meters ___ calibrated.",
        "is",
        "are",
        "be",
        "have",
        "Neither of takes singular agreement here.",
    ),
    (
        "The data were collected ___ a period of six weeks.",
        "over",
        "among",
        "between",
        "until",
        "Over introduces the duration of a process.",
    ),
    (
        "If the relay had failed, the circuit ___ opened.",
        "would have",
        "would",
        "will",
        "has",
        "A condition contrary to a past fact takes would have with a past participle.",
    ),
    (
        "The signal is too weak ___ detected.",
        "to be",
        "being",
        "to",
        "for",
        "The passive infinitive is to be detected.",
    ),
    (
        "Each of these boards ___ a sensor.",
        "contains",
        "contain",
        "have",
        "containing",
        "Each is the singular subject.",
    ),
    (
        "The technician insisted ___ repeating the test.",
        "on",
        "at",
        "to",
        "from",
        "Insist on is followed by a noun or gerund.",
    ),
    (
        "The lab has been open ___ Monday.",
        "since",
        "for",
        "during",
        "while",
        "Since introduces the starting point.",
    ),
    (
        "The new design uses ___ components than the old design.",
        "fewer",
        "few",
        "least",
        "much",
        "Use fewer with a countable plural in this comparison.",
    ),
    (
        "By the time we arrived, the test ___ already ended.",
        "had",
        "has",
        "will",
        "is",
        "The earlier of two past events uses the past perfect.",
    ),
    (
        "The output depends ___ the reference voltage.",
        "on",
        "in",
        "by",
        "with",
        "Depend takes the preposition on.",
    ),
]


def rounded(value, places):
    unit = Decimal(1).scaleb(-places)
    return float(Decimal(str(value)).quantize(unit, rounding=ROUND_HALF_UP))


def form(n):
    rng = Random(4200 + n)
    paper = f"mock-{n:02}"
    rows = []

    def add(subject, topic, text, value, why, choices=None, kind="MCQ"):
        answer = str(value)
        if choices is not None:
            if kind == "MSQ":
                options = list(choices)
                correct = set(value)
            else:
                options = [answer, *map(str, choices)]
                correct = {answer}
            assert len(set(options)) == len(options) == 4 and correct <= set(options), (
                n,
                text,
                options,
            )
            rng.shuffle(options)
            answer = "".join("ABCD"[i] for i, o in enumerate(options) if o in correct)
        else:
            options = None
            kind = "NAT"
        rows.append(
            dict(
                subject=subject,
                topic=topic,
                text=text,
                kind=kind,
                marks=marks,
                options=options,
                answer=answer,
                why=why,
            )
        )

    def num(s, t, question, x, why, force=False):
        # Alternate free entry and recognition across forms.
        if force or (len(rows) + n) % 3 == 0:
            add(s, t, question, x, why)
        else:
            candidates = list(
                dict.fromkeys([2 * x, x + 1, x - 1, x * 3, x + 2, x // 2, x + 10, x - 2])
            )
            candidates = [v for v in candidates if v != x and (x <= 0 or v >= 0)]
            add(s, t, question, x, why, rng.sample(candidates, 3))

    def multi(s, t, question, pairs, why):
        add(
            s,
            t,
            question,
            [str(k) for k, v in pairs if v],
            why,
            [str(k) for k, v in pairs],
            "MSQ",
        )

    a = n + 2
    b = 2 * n + 3
    c = 3 * n + 4
    marks = 1
    word, right, *wrong = VOCAB[n - 1]
    add(
        9,
        "Vocabulary",
        f"Which expression is closest in meaning to “{word}”?",
        right,
        f"“{word}” means {right}.",
        wrong,
    )
    prompt, right, *others, why = GRAMMAR[n - 1]
    add(9, "Grammar", prompt, right, why, others)
    num(
        9,
        "Quantitative aptitude",
        f"A batch contains {a * 50} chips. {2 * n}% fail inspection. How many pass?",
        a * (50 - n),
        f"The yield is {100 - 2 * n}%. Multiply the batch size by {1 - 0.02 * n:.2f}.",
    )
    num(
        9,
        "Counting",
        f"A group has {a + 3} members. In how many ways can it choose a chair and a different secretary?",
        (a + 3) * (a + 2),
        f"The roles differ. Multiply {a + 3} choices by {a + 2}.",
    )
    num(
        9,
        "Spatial reasoning",
        f"A rover moves {3 * a} m east, {4 * a} m north, then {6 * a} m west. How far is it from the start in metres?",
        5 * a,
        f"The net legs are {3 * a} and {4 * a}. Apply Pythagoras.",
    )
    marks = 2
    num(
        9,
        "Work rates",
        f"Two printers take {3 * a} and {6 * a} minutes respectively to print a batch. At constant rates, how many minutes do they need together for three such batches?",
        6 * a,
        f"Together they print one batch in {2 * a} minutes. Triple this.",
    )
    num(
        9,
        "Averages",
        f"The mean of {b} readings is {a + 20}. Removing a reading leaves a mean of {a + 19}. What was removed?",
        a + 19 + b,
        f"Subtract the remaining sum ({b - 1} × {a + 19}) from the original sum ({b} × {a + 20}).",
    )
    num(
        9,
        "Arrangements",
        f"Exactly two of {a + 4} seats in a row must be left empty. How many pairs of empty seats are nonadjacent?",
        comb(a + 4, 2) - (a + 3),
        f"There are {comb(a + 4, 2)} pairs, of which {a + 3} are adjacent.",
    )
    num(
        9,
        "Ratios",
        f"A solution contains {a * 3} L at 20% salt. How many litres of 50% solution give a 30% mixture? Assume additive volumes.",
        a * 3 // 2 if a % 2 == 0 else a * 3 / 2,
        f"Balance salt. 0.20 × {3 * a} + 0.50x = 0.30({3 * a} + x).",
        True,
    )
    num(
        9,
        "Inclusion and exclusion",
        f"Out of {100 + a} students, {50 + a} take networks and {50 + n} take control. If {a} take neither, how many take both?",
        a + n,
        "Add the two class sizes and subtract the number taking at least one.",
    )
    marks = 1
    num(
        8,
        "Matrix properties",
        f"The matrix with rows ({a}, 2) and (3, {b}) has what determinant?",
        a * b - 6,
        "Multiply along each diagonal and subtract the off-diagonal product.",
    )
    num(
        8,
        "Calculus",
        f"For f(x) = x³ − {a}x² + {b}x, find f′(2).",
        12 - 4 * a + b,
        "Differentiate term by term, giving 3x² − 2ax + b with the printed coefficients.",
    )
    multi(
        8,
        "Linear algebra",
        f"A real symmetric matrix has eigenvalues −{a}, 0 and {b}. Select all true statements.",
        [
            ("It is singular", 1),
            ("Its rank is two", 1),
            ("It is positive semidefinite", 0),
            (f"Its trace is {a + b}", 0),
        ],
        "Orthogonal diagonalization gives two nonzero eigenvalues, a negative eigenvalue, zero determinant and trace equal to the eigenvalue sum.",
    )
    num(
        8,
        "Differential equations",
        f"Given y′ + {a}y = {c} and y(0) = 2, find y′(0).",
        c - 2 * a,
        f"Substitute the initial value to get {c} − 2 × {a}.",
    )
    num(
        8,
        "Probability",
        f"A fair coin is tossed {a + 2} times. How many outcomes have exactly two heads?",
        comb(a + 2, 2),
        f"Choose two positions from {a + 2}. Order of the two heads does not matter.",
    )
    num(
        0,
        "Sampling theorem",
        f"The signal x(t) = cos({2 * a}πt) + sin({2 * b}πt) is sampled. What is its Nyquist rate in Hz?",
        2 * b,
        f"The larger frequency is {b} Hz. Double it.",
    )
    num(
        0,
        "Discrete-time signals",
        f"Find the fundamental period in samples of cos(2π × 3n/{b + 4}).",
        (b + 4) // gcd(3, b + 4),
        "Reduce the normalized frequency to lowest terms. Its denominator is the period.",
    )
    multi(
        0,
        "LTI systems",
        f"Which properties hold for the system y[k] = x[k] + {a}x[k−2]?",
        [("Causal", 1), ("Linear", 1), ("Memoryless", 0), ("Time invariant", 1)],
        "A constant weighted sum of present and past inputs is causal, linear and shift invariant. The delay introduces memory.",
    )
    num(
        1,
        "DC circuits",
        f"Two resistors of {3 * a} Ω and {6 * a} Ω are in parallel. Find the equivalent resistance in Ω.",
        2 * a,
        "Divide their product by their sum.",
    )
    num(
        1,
        "AC circuits",
        f"What is the magnitude in Ω of the impedance {3 * b} + j{4 * b} Ω?",
        5 * b,
        "Take the square root of the sum of squared components.",
    )
    num(
        2,
        "Op-amps",
        f"An ideal inverting amplifier has input resistance 2 kΩ and feedback resistance {2 * a} kΩ. For a 3 mV input, find the output in mV within the linear range.",
        -3 * a,
        "Multiply the input by the negative ratio of feedback to input resistance.",
    )
    num(
        2,
        "Transistor amplifiers",
        f"A forward-active BJT carries {a} mA at a thermal voltage of 25 mV. Find its transconductance in mS.",
        40 * a,
        "Use gₘ = I꜀ / Vₜ and convert siemens to millisiemens.",
    )
    num(
        3,
        "Number systems",
        f"What is the largest positive signed integer representable in {a + 2}-bit two’s complement?",
        2 ** (a + 1) - 1,
        "With one sign bit, the upper endpoint is 2 raised to the number of remaining bits, minus one.",
    )
    num(
        3,
        "Sequential circuits",
        f"A modulo-{2**a - 1} counter uses the minimum possible number of flip-flops. How many are required?",
        a,
        "Take the ceiling of the base-two logarithm of the number of states.",
    )
    multi(
        3,
        "Boolean algebra",
        f"A logic function of {a} independent binary inputs is 1 only when all inputs are 1. Which statements hold?",
        [
            ("It is an AND function", 1),
            (f"It has {2**a - 1} zero rows", 1),
            ("It is an XOR function", 0),
            ("Its complement is NOR", 0),
        ],
        "The truth table has 2 raised to the input count rows. Only one produces 1. Its complement is NAND.",
    )
    num(
        4,
        "Carrier transport",
        f"Carrier mobility is {100 * a} cm²/(V·s). In a weak uniform field of {b} V/cm, find drift speed in cm/s.",
        100 * a * b,
        "Drift speed equals mobility times electric field.",
    )
    num(
        4,
        "MOSFET operation",
        f"A long-channel MOSFET operates in saturation at {a} mA with overdrive 0.5 V. What is gₘ in mS ignoring channel length modulation?",
        4 * a,
        "For a square-law device, gₘ = 2Iᴅ / Vₒᵥ.",
    )
    num(
        5,
        "Feedback",
        f"A unity negative feedback loop has open-loop transfer {a}/(s+{b}). Find the magnitude of its closed-loop pole in rad/s.",
        a + b,
        "The closed-loop denominator is s plus the sum of the two constants.",
    )
    multi(
        5,
        "Stability",
        f"An LTI system has transfer function 1/[(s+{a})(s+{b})] and is causal. Which statements are true?",
        [
            ("BIBO stable", 1),
            ("No finite zeros", 1),
            ("Contains an integrator", 0),
            ("Has a repeated pole", 0),
        ],
        "Both poles are distinct and strictly negative. The numerator is constant.",
    )
    num(
        6,
        "Plane waves",
        f"A plane wave of frequency {a} MHz travels in vacuum. Using c = 3 × 10⁸ m/s, what is its wavelength in metres rounded to two decimals?",
        rounded(300 / a, 2),
        "Divide propagation speed by frequency in Hz.",
        True,
    )
    num(
        6,
        "Transmission lines",
        f"A line with real characteristic impedance 50 Ω is terminated by {50 * a} Ω. Find the standing wave ratio.",
        a,
        "For a purely resistive load above the line impedance, the ratio is Rᴸ/Z₀.",
    )
    num(
        7,
        "Modulation",
        f"For conventional AM with highest message frequency {b} kHz, find the transmission bandwidth in kHz.",
        2 * b,
        "Two sidebands each have the message bandwidth.",
    )
    num(
        7,
        "Digital communication",
        f"For uncoded {2**a}-ary signaling at {b} kbaud, what is the bit rate in kbit/s with a fixed length mapping?",
        a * b,
        f"Each symbol encodes {a} bits. Multiply by the symbol rate.",
    )
    num(
        7,
        "Source entropy",
        f"A source emits one of {2 ** (a + 1)} symbols independently and uniformly. Find entropy in bits per symbol.",
        a + 1,
        "For equiprobable symbols, entropy is log₂ of alphabet size.",
    )
    num(
        1,
        "Stored energy",
        f"A {2 * a} μF capacitor is charged to {b} V. Find its stored energy in μJ.",
        a * b * b,
        "Use half the capacitance times the square of the voltage.",
    )
    assert len(rows) == 35
    marks = 2
    num(
        8,
        "Linear algebra",
        f"The 3 × 3 matrix A has eigenvalues 1, 2 and {a}. Find det(A² + I).",
        10 * (a * a + 1),
        f"Apply the polynomial to each eigenvalue. Multiply 2, 5 and {a * a + 1}.",
    )
    num(
        8,
        "Multiple integrals",
        f"Integrate x + y over the triangle x ≥ 0, y ≥ 0, x + y ≤ {3 * a}.",
        9 * a**3,
        "With side L the triangle has area L²/2. The average of the linear integrand is its value at the centroid, 2L/3.",
    )
    num(
        8,
        "Probability",
        f"A box contains {a} red and {b} blue balls. Two are drawn without replacement. Find the probability of different colours, rounded to three decimals.",
        rounded(2 * a * b / ((a + b) * (a + b - 1)), 3),
        f"Count {a * b} mixed pairs out of {comb(a + b, 2)} pairs.",
        True,
    )
    num(
        8,
        "Vector calculus",
        f"Find the outward flux of F = ({a}x, {b}y, z) through a cube of side 2.",
        8 * (a + b + 1),
        "By the divergence theorem the flux is the constant divergence times the volume, 8.",
    )
    num(
        0,
        "Convolution",
        f"Two sequences beginning at index 0 have samples [1, {a}, 2] and [{b}, 3, 1] respectively, and zero elsewhere. Find sample 2 of their linear convolution.",
        1 + 3 * a + 2 * b,
        "Reverse the second sequence and take the dot product at shift two.",
    )
    num(
        0,
        "Aliasing",
        f"A {3 * b + a} kHz cosine is sampled at {b} kHz. What tone frequency in kHz will ideal baseband reconstruction give?",
        min(a, b - a),
        "Subtract the nearest integer multiple of the sampling frequency and take the absolute value.",
    )
    num(
        0,
        "Fourier series",
        f"Find the average power of x(t) = 2 + {2 * a}cos(4πt) + {2 * b}sin(8πt).",
        4 + 2 * a * a + 2 * b * b,
        "Orthogonal harmonics contribute half their squared amplitudes. Add the squared DC level.",
    )
    multi(
        0,
        "Z-transform",
        f"A causal signal has Z-transform z/(z − 1/{a}). Which statements are true?",
        [
            ("The unit circle lies in the ROC", 1),
            ("The sequence is absolutely summable", 1),
            ("The sequence is finite in duration", 0),
            (f"The ROC is |z| < 1/{a}", 0),
        ],
        "The causal geometric sequence decays because its pole is inside the unit circle. The ROC extends outward.",
    )
    num(
        1,
        "Transients",
        f"A {a} μF capacitor discharges from {b} V through 2 kΩ. At what time in ms does the voltage first equal its initial value divided by e²?",
        4 * a,
        "Two time constants are required. The time constant in ms is resistance in kΩ times capacitance in μF.",
    )
    num(
        1,
        "Network theorems",
        f"A {4 * a} V ideal source feeds an unloaded divider of two 4 Ω resistors. Find the maximum power in W a resistive load across the lower resistor can receive. Round to one decimal.",
        a * a / 2,
        "The open-circuit voltage is half the source. With the source shorted the resistance is 2 Ω. Use Vₜₕ²/(4Rₜₕ).",
        True,
    )
    num(
        1,
        "AC power",
        f"A load {3 * a} + j{4 * a} Ω is driven by {10 * a} V rms. Find real power in watts.",
        12 * a,
        "The impedance magnitude is five times the common factor, so the rms current is 2 A. Use I²R.",
    )
    num(
        2,
        "Active filters",
        f"An ideal inverting integrator uses R = {a} kΩ, C = 1 μF and starts at 0 V. A 0.5 V step is applied. Find output voltage in V at {2 * a * a} ms, assuming no clipping.",
        -a,
        "Output equals −Vᵢₙt/(RC). Here RC in ms equals the numerical resistance in kΩ.",
    )
    num(
        2,
        "Feedback amplifiers",
        f"A negative feedback amplifier has gain {100 * a} and feedback factor 0.01. What is its closed-loop gain rounded to two decimals?",
        rounded(100 * a / (1 + a), 2),
        "Divide the open-loop gain by one plus the loop gain.",
        True,
    )
    num(
        2,
        "Small-signal gain",
        f"A common-source amplifier has gₘ = {a} mS, drain resistance 6 kΩ and load 3 kΩ. Ignore body effect and channel length modulation. With source at AC ground, find the signed gain.",
        -2 * a,
        "The parallel load is 2 kΩ. The voltage gain equals minus gₘ times this load.",
    )
    num(
        3,
        "Sequential timing",
        f"Two registers have clock-to-Q delay {a} ns and setup time 2 ns. Their combinational path has three gates of delay {b} ns each. Find maximum clock frequency in MHz to two decimals with zero skew.",
        rounded(1000 / (a + 2 + 3 * b), 2),
        "Sum clock-to-Q, path and setup delays in ns, then divide 1000 by the sum.",
        True,
    )
    num(
        3,
        "Memory addressing",
        f"A memory of {2**a} Ki words of 16 bits uses chips of 1 Ki words of 4 bits. Find the minimum number of chips.",
        4 * 2**a,
        "Four chips are required across the word. Multiply by the required depth in Ki words.",
    )
    multi(
        3,
        "Counters",
        f"A synchronous binary counter cycles from 0 to {2**a - 1} with one increment per rising edge. It starts at zero. Select the true statements.",
        [
            (f"The period is {2**a} clock cycles", 1),
            (f"The minimum storage is {a} flip-flops", 1),
            ("The least significant bit toggles every cycle", 1),
            ("It is a one-hot counter", 0),
        ],
        "The complete binary range requires one bit per power of two. Each increment flips the lowest bit.",
    )
    num(
        4,
        "Semiconductor physics",
        f"At equilibrium nᵢ = 10¹⁰ cm⁻³ and the electron density is {a} × 10¹⁵ cm⁻³ in a non-degenerate sample. Find hole density in cm⁻³ rounded to two decimals.",
        rounded(1e5 / a, 2),
        "The mass-action law gives p = nᵢ²/n.",
        True,
    )
    num(
        4,
        "PN junction",
        f"A diode follows I = Iₛ exp(V/Vₜ), with Vₜ = 25 mV. Starting at {a} mA, its voltage rises by 25 ln(4) mV. Find the new small-signal resistance in Ω to two decimals.",
        rounded(25 / (4 * a), 2),
        "Current rises by a factor of four. The incremental resistance is Vₜ divided by the new current.",
        True,
    )
    num(
        4,
        "MOSFET operation",
        f"An ideal long-channel MOSFET in saturation carries {b} mA at overdrive 0.2 V. What current in mA flows at 0.6 V overdrive if saturation is maintained?",
        9 * b,
        "The saturation current scales with overdrive squared. A threefold overdrive gives nine times the current.",
    )
    num(
        5,
        "Second-order systems",
        f"The denominator of a standard second-order system is s² + {6 * a}s + {25 * a * a}. Find the damped natural frequency in rad/s.",
        4 * a,
        f"The poles are −{3 * a} ± j{4 * a}. The imaginary part gives the damped frequency.",
    )
    num(
        5,
        "Steady-state error",
        f"A stable unity feedback loop has G(s) = K/[s(s+{a})]. A unit ramp produces steady-state error 0.2. Determine K.",
        5 * a,
        "Velocity error constant is K divided by the nonzero pole magnitude. Its reciprocal is the ramp error.",
    )
    multi(
        5,
        "Routh stability",
        f"The characteristic polynomial is s³ + {a}s² + 2s + K. Which values of K yield asymptotic stability?",
        [(str(a), 1), (str(2 * a - 1), 1), (str(2 * a), 0), ("0", 0)],
        f"The Routh first column requires 0 < K < {2 * a}. Boundary values are excluded.",
    )
    num(
        6,
        "Waveguides",
        f"An air-filled rectangular waveguide has width {a} cm and height {a / 2:g} cm. Using c = 3 × 10⁸ m/s, find TE₁₀ cutoff in GHz to two decimals.",
        rounded(15 / a, 2),
        "For TE₁₀ use c divided by twice the width in metres.",
        True,
    )
    num(
        6,
        "Transmission lines",
        f"A lossless quarter-wave transformer matches a 50 Ω line to {50 * a * a} Ω. Find the required characteristic impedance in Ω.",
        50 * a,
        "The transformer impedance is the geometric mean of the load and the feed impedance.",
    )
    num(
        6,
        "Electromagnetic induction",
        f"A {b}-turn coil of area {a} cm² is normal to a uniform field. The field increases at 20 T/s. Find the magnitude of induced emf in mV.",
        2 * a * b,
        "Multiply turns by area in m² and by the field derivative. Convert volts to mV.",
    )
    num(
        7,
        "Channel capacity",
        f"An AWGN channel has bandwidth {a} MHz and a linear SNR of {2 ** (n + 1) - 1}. What is its Shannon capacity in Mbit/s?",
        a * (n + 1),
        f"Use B log₂(1 + SNR). The logarithm equals {n + 1}.",
    )
    num(
        7,
        "PCM",
        f"A {a} kHz baseband signal is sampled at 1.5 times its Nyquist rate. Each sample uses {2 ** (n + 3)} uniform quantization levels with fixed length coding. Find the bit rate in kbit/s.",
        3 * a * (n + 3),
        f"The sample rate is {3 * a} kHz. Every sample needs {n + 3} bits.",
    )
    num(
        7,
        "Frequency modulation",
        f"An FM signal has maximum frequency deviation {c} kHz and maximum modulating frequency {a} kHz. Estimate the occupied bandwidth in kHz using Carson’s rule.",
        2 * (c + a),
        "Carson’s rule doubles the sum of peak deviation and highest message frequency.",
    )
    num(
        7,
        "Coding",
        f"A binary linear block code has minimum distance {2 * a + 1}. How many bit errors per codeword can it guarantee to correct?",
        a,
        "Disjoint decoding spheres require 2t < dₘᵢₙ. Use floor((dₘᵢₙ − 1)/2).",
    )
    assert len(rows) == 65
    # Sample alternatives within each subject and mark band so that the
    # syllabus weights stay fixed while the concepts vary between forms.
    if n > 1:
        base, rows = rows, []
        marks = 1
        num(
            9,
            "Percentages",
            f"The price of a ₹{100 * a} kit rises by 10% and then falls by 10%. Find the net decrease in rupees.",
            a,
            "The successive multipliers give 1.10 × 0.90 = 0.99 of the original price.",
        )
        num(
            9,
            "Geometry",
            f"A cube is painted on all faces and cut into {a**3} identical smaller cubes. How many small cubes have paint on exactly two faces?",
            12 * (a - 2),
            f"Each of the 12 edges has {a - 2} non-corner cubes.",
        )
        num(
            8,
            "Complex numbers",
            f"For z = {3 * a} − j{4 * a}, find z times its complex conjugate.",
            25 * a * a,
            "Multiply by the conjugate to obtain the sum of squares of the real and imaginary parts.",
        )
        num(
            8,
            "Series",
            f"Find the sum to infinity of a geometric series starting at {a} with common ratio 0.75.",
            4 * a,
            "Divide the initial term by 1 − 0.75.",
        )
        num(
            0,
            "Fourier series",
            f"A periodic pulse train has period {4 * a} ms. In every period it is {4 * b} V for {a} ms and zero otherwise. Find its DC component in volts.",
            b,
            "The DC component is the pulse height times the duty ratio, 1/4.",
        )
        num(
            1,
            "Inductors",
            f"A constant voltage of {a} V is applied to an ideal 2 mH inductor initially carrying zero current. What is the current in A after 6 ms?",
            3 * a,
            "Integrate di/dt = V/L for 6 ms.",
        )
        num(
            2,
            "Decibels",
            f"An amplifier has a voltage gain of 10^{n}. Find the voltage gain in decibels.",
            20 * n,
            "Voltage gain in dB is twenty times the base-ten logarithm of the gain.",
        )
        num(
            3,
            "Multiplexers",
            f"Using only 2-to-1 multiplexers, how many devices are required to implement a {2**a}-to-1 multiplexer with independent data inputs?",
            2**a - 1,
            "Each device reduces the number of candidate signals by one. Reduce the input count to one.",
        )
        num(
            4,
            "Diode circuits",
            f"A {a + 0.7:g} V DC source drives a forward-biased diode through a 2 kΩ resistor. Assuming a constant 0.7 V drop, find current in mA.",
            a / 2,
            "Subtract the diode drop and divide by the series resistance in kΩ.",
            True,
        )
        num(
            5,
            "Time response",
            f"A first-order system has transfer function {a}/(s+{a}). Find its time constant in ms, rounded to two decimals.",
            rounded(1000 / a, 2),
            "The time constant in seconds is the reciprocal of the pole magnitude.",
            True,
        )
        num(
            6,
            "Electrostatics",
            f"An isolated point charge produces a field of {9 * a} V/m at distance 1 m in vacuum. Find the field magnitude at 3 m in V/m.",
            a,
            "The field decreases with the square of distance. Divide by nine.",
        )
        num(
            7,
            "Signal-to-noise ratio",
            f"The signal power is {a * 10} mW and noise power is {a} μW. Find SNR in dB.",
            40,
            "Convert both to μW. The power ratio is 10⁴, giving 40 dB.",
        )
        marks = 2
        num(
            9,
            "Relative motion",
            f"A train {10 * a} m long passes a pole in 5 seconds and a platform in 17 seconds. Find the length of the platform in metres.",
            24 * a,
            "Multiply the train speed (length divided by 5) by the extra 12 seconds.",
        )
        num(
            9,
            "Clock arithmetic",
            f"A clock gains {a} minutes per real hour. Set correctly at noon, how many real minutes later will it first display 5:00 pm? Round to two decimals.",
            rounded(18000 / (60 + a), 2),
            "Each real hour advances the display by 60 plus the gain in minutes. Divide 300 by this factor and convert hours to minutes.",
            True,
        )
        num(
            8,
            "Conditional probability",
            f"One of two boxes is chosen uniformly, then a ball uniformly from that box. Box I has {a} red and {b} blue balls. Box II has {b} red and {a} blue. Given red, find the probability of Box I to three decimals.",
            rounded(a / (a + b), 3),
            "The equal priors and equal box sizes cancel in Bayes’ formula. Divide the red count in Box I by the total red count.",
            True,
        )
        num(
            8,
            "Eigenvalues",
            f"A real 2 × 2 matrix has trace {a + b} and determinant {a * b}. Find the larger eigenvalue of its inverse to three decimals.",
            rounded(1 / a, 3),
            f"The characteristic polynomial factors into (λ − {a})(λ − {b}). Inversion reciprocates the eigenvalues.",
            True,
        )
        num(
            0,
            "Difference equations",
            f"An initially relaxed causal system satisfies y[k] = 0.5y[k−1] + x[k]. Its input is a step of amplitude {8 * a} starting at k = 0. Find y[2].",
            14 * a,
            "Sum the first three terms of the step response. The input is multiplied by 1 + 1/2 + 1/4.",
        )
        num(
            1,
            "Resonance",
            f"A series RLC circuit uses L = {a} mH, C = {1000 / a:g} μF and R = 2 Ω. At resonance a {2 * a} V rms source drives the circuit. Find the average resistor power in watts.",
            2 * a * a,
            "The reactances cancel at resonance. Divide the squared rms voltage by R.",
        )
        num(
            2,
            "Op-amp circuits",
            f"An ideal inverting summer with 12 kΩ feedback receives {a} mV through 3 kΩ and −{b} mV through 6 kΩ. The non-inverting terminal is grounded. Find the output in mV without saturation.",
            2 * b - 4 * a,
            "The two input gains are −4 and −2 respectively. Add the signed contributions.",
        )
        num(
            3,
            "ADC",
            f"An ideal {a + 1}-bit ADC spans 0 to {2 ** (a + 1)} mV with uniform half-open bins and zero-based codes. What is the decimal output for {3 * a + 0.5} mV?",
            3 * a,
            "The step size is 1 mV. Take the integer part of the input in mV.",
        )
        num(
            4,
            "BJT bias",
            f"A forward-active transistor has current gain β = {10 * a - 1}. A 1 kΩ emitter resistor drops {a} V. Find the collector current in mA to one decimal.",
            (10 * a - 1) / 10,
            "Emitter current equals the voltage drop divided by 1 kΩ. Multiply by β/(β+1).",
            True,
        )
        num(
            5,
            "State space",
            f"The state matrix has rows (0, 1) and (−{a * b}, −{a + b}). With initial state ({a}, 0) and zero input, find the second component of the state derivative at time zero.",
            -a * a * b,
            "Multiply the second row of the state matrix by the given initial state.",
        )
        num(
            6,
            "Dielectrics",
            f"An isolated charged parallel-plate capacitor stores {a * b} μJ. A lossless dielectric with relative permittivity {a} fills the gap. Ignoring fringing, find the new energy in μJ.",
            b,
            "Charge stays fixed. The capacitance increases by the permittivity ratio, reducing Q²/(2C) by that factor.",
        )
        num(
            7,
            "Matched filtering",
            f"A real rectangular pulse of amplitude {a} V and duration 2 ms is received in white noise with two-sided PSD 0.001 V²/Hz. Find peak matched-filter output SNR as a linear ratio.",
            2 * a * a,
            "Divide the pulse energy (amplitude squared times duration in seconds) by the two-sided noise density.",
        )
        alternatives = rows
        rows = base
        for q in alternatives:
            pool = [
                i
                for i, r in enumerate(rows)
                if (q["subject"], q["marks"]) == (r["subject"], r["marks"])
                and r["kind"] != "MSQ"
                and r["topic"] not in ("Grammar", "Vocabulary")
                and r not in alternatives
            ]
            if pool and rng.random() < 0.72:
                rows[rng.choice(pool)] = q
    offset = 0
    for group in (
        rows[:5],
        rows[5:10],
        [q for q in rows[10:] if q["marks"] == 1],
        [q for q in rows[10:] if q["marks"] == 2],
    ):
        rng.shuffle(group)
        for question in group:
            offset += 1
            yield dict(
                **question, id=f"{paper}-{offset}", number=offset, paper=paper, year=0
            )


def originals():
    for i in range(1, 11):
        yield from form(i)
