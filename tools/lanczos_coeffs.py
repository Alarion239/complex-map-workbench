#!/usr/bin/env python3
"""The Lanczos coefficients of the GPU's Gamma (src/glsl.js, CX_LANCZOS in GAMMA_LIB; issue #4038), from Lanczos's
closed form (C. Lanczos, A precision approximation of the Gamma function, SIAM J. Numer. Anal. B 1, 1964), with the
error of the approximation on the line where its sup lies. A development tool, as tools/dh_reference.py: nothing here
ships, and CI does not run it.

    pip install mpmath
    python3 tools/lanczos_coeffs.py [--g 2.828125] [--n 5] [-o test/fixtures/lanczos6.json] [--dps 40] [--check]

The form (FORM below): Gamma(Z) = S(Z) (Z + g - 1/2)^(Z - 1/2) e^-(Z + g - 1/2) for Re Z >= 1/2, with
S(Z) = sqrt(2 pi) (c0 + sum_{k=1..n} c_k / (Z + k - 1)): S has its poles at 0, -1, .., -(n - 1), and there is no 1/Z
factor. The c_k come from Lanczos's series A(z) = p_0 / 2 + sum_k p_k z (z - 1) .. (z - k + 1) / ((z + 1) .. (z + k))
for Gamma(z + 1) = sqrt(2 pi) (z + g + 1/2)^(z + 1/2) e^-(z + g + 1/2) A(z), whose p_k are
(sqrt 2 / pi) sum_{l<=k} C(2k, 2l) Gamma(l + 1/2) (l + g + 1/2)^-(l + 1/2) e^(l + g + 1/2), C(2k, 2l) the coefficient of
x^(2l) in the Chebyshev polynomial T_2k; c_0 = A(infinity) and c_k is A's residue at z = -k (Z = z + 1).

The relative error |approximation / Gamma - 1| is analytic and bounded on Re Z >= 1/2, so its sup there is on the line
Re Z = 1/2 (or at infinity, where it tends to |c0 - 1|): it is taken on that line, |Im Z| <= 300 on a grid refined at
each local maximum, and at |Im Z| = 1e3, 1e4, 1e6. Printed: the sup with the exact coefficients, the sup with the
shader's float32 literals (c0 .. cn, g - 1/2 and sqrt(2 pi), each rounded to float32) in exact arithmetic, and the
fixture's head figure: Godfrey's g = 5 set in its own form (a 1/Z factor) with its float32 literals, the bar of #4038.
--check prints the same formula's sets against Godfrey's g = 5 (Numerical Recipes), CX's g = 7 (src/cx.js, LZ) and
Boost's lanczos6m24 at its g = 1.428456135094165802001953125 (whose set, rejected on its error, this prints with --g
1.428456135094165802001953125). -o writes the fixture test/t_glsl_lanczos.js reads, with that set's float32 literals
as its control; the GLSL line of the literals is printed for src/glsl.js.
"""
import argparse
import json
import pathlib
import re

import mpmath as mp

ROOT = pathlib.Path(__file__).resolve().parent.parent
FORM = ('Gamma(Z) = S(Z) (Z + g - 1/2)^(Z - 1/2) e^-(Z + g - 1/2), S(Z) = sqrt(2 pi) (c0 + sum_{k=1..n} c_k / (Z + k - 1)), '
        'Re Z >= 1/2; S has its poles at 0 .. -(n - 1), no 1/Z factor')
LINE = 'Re Z = 1/2, |Im Z| <= 300 (grid 0.01 to 20, 0.05 to 300, refined at each local maximum) and |Im Z| = 1e3, 1e4, 1e6'
# reference sets for --check (each a published table, compared with this file's formula; none of them ships from here)
GODFREY_G5 = ['1.000000000190015', '76.18009172947146', '-86.50532032941677', '24.01409824083091', '-1.231739572450155',
              '0.1208650973866179e-2', '-0.5395239384953e-5']
BOOST_6M24_G = '1.428456135094165802001953125'
BOOST_6M24_NUM = ['58.52061591769095910314047740215847630266', '182.5248962595894264831189414768236280862',
                  '211.0971093028510041839168287718170827259', '112.2526547883668146736465390902227161763',
                  '27.5192015197455403062503721613097825345', '2.50662858515256974113978724717473206342']


def cheb_even(k):
    """The coefficients of x^0, x^2, .., x^(2k) in T_2k (integers)."""
    t0, t1 = [1], [0, 1]
    for _ in range(2 * k - 1):
        t2 = [0] + [2 * a for a in t1]
        t0, t1 = t1, [a - (t0[i] if i < len(t0) else 0) for i, a in enumerate(t2)]
    t = t0 if k == 0 else t1
    return [t[2 * j] for j in range(k + 1)]


def coeffs(g, n):
    """c0 .. cn of FORM at g (mpf), from Lanczos's closed form."""
    g = mp.mpf(g)
    F = [mp.sqrt(2) / mp.pi * mp.gamma(lv + mp.mpf(1) / 2) * mp.power(lv + g + mp.mpf(1) / 2, -(lv + mp.mpf(1) / 2))
         * mp.exp(lv + g + mp.mpf(1) / 2) for lv in range(n + 1)]
    p = [mp.fsum(C * F[j] for j, C in enumerate(cheb_even(k))) for k in range(n + 1)]
    c = [p[0] / 2 + mp.fsum(p[1:])]
    for k in range(1, n + 1):
        # the residue at z = -k of each term z (z - 1) .. (z - m + 1) / ((z + 1) .. (z + m)), m >= k
        r = mp.mpf(0)
        for m in range(k, n + 1):
            num = mp.fprod(-k - j for j in range(m))
            den = mp.fprod(-k + j for j in range(1, m + 1) if j != k)
            r += p[m] * num / den
        c.append(r)
    return c


def f32(x):
    """x rounded to the nearest float32 (normal range), as an mpf."""
    with mp.workprec(24):
        return +mp.mpf(x)


def f32_literal(x):
    """The shortest decimal that reads back as the float32 nearest x."""
    v = f32(x)
    for d in range(1, 12):
        s = mp.nstr(v, d, min_fixed=-4, max_fixed=8)
        if f32(mp.mpf(s)) == v:
            s = s if ('.' in s or 'e' in s) else s + '.0'
            return s.replace('e-0', 'e-').replace('e+', 'e')
    raise ValueError(x)


def rel_err_new(c, shift, s2p, Z):
    """|approximation / Gamma - 1| at Z, FORM with these coefficients, g - 1/2 and sqrt(2 pi)."""
    S = s2p * (c[0] + mp.fsum(ck / (Z + k - 1) for k, ck in enumerate(c) if k))
    t = Z + shift
    return abs(mp.expm1(mp.log(S) + (Z - mp.mpf(1) / 2) * mp.log(t) - t - mp.loggamma(Z)))


def rel_err_head(c, s2p, Z):
    """The same for Godfrey's form: Gamma(Z) = sqrt(2 pi) / Z (c0 + sum c_k / (Z + k)) (Z + 5.5)^(Z + 1/2) e^-(Z + 5.5)."""
    S = s2p * (c[0] + mp.fsum(ck / (Z + k) for k, ck in enumerate(c) if k)) / Z
    t = Z + mp.mpf('5.5')
    return abs(mp.expm1(mp.log(S) + (Z + mp.mpf(1) / 2) * mp.log(t) - t - mp.loggamma(Z)))


def sup_line(err):
    """The sup of err(Z) on LINE: (value, Im Z at it)."""
    half = mp.mpf(1) / 2
    ys = [mp.mpf(i) / 100 for i in range(2001)] + [20 + mp.mpf(i) / 20 for i in range(1, 5601)]
    e = [err(mp.mpc(half, y)) for y in ys]
    best = max((v, y) for v, y in zip(e, ys, strict=True))
    for i in range(1, len(ys) - 1):
        if e[i] >= e[i - 1] and e[i] >= e[i + 1]:
            a, b = ys[i - 1], ys[i + 1]
            for _ in range(40):
                m1, m2 = a + (b - a) / 3, b - (b - a) / 3
                if err(mp.mpc(half, m1)) < err(mp.mpc(half, m2)):
                    a = m1
                else:
                    b = m2
            y = (a + b) / 2
            best = max(best, (err(mp.mpc(half, y)), y))
    for y in (mp.mpf(10) ** 3, mp.mpf(10) ** 4, mp.mpf(10) ** 6):
        best = max(best, (err(mp.mpc(half, y)), y))
    return best


def cx_lz():
    """CX's g = 7 set, as src/cx.js holds it."""
    m = re.search(r'const LZ = \[([^\]]*)\]', (ROOT / 'src' / 'cx.js').read_text())
    return [s.strip() for s in m.group(1).split(',') if s.strip()]


def boost_pf():
    """Boost's lanczos6m24 num / (z (z + 1) .. (z + 4)) as c0 + sum c_k / (Z + k - 1), divided by sqrt(2 pi)."""
    num = [mp.mpf(s) for s in BOOST_6M24_NUM]
    s2p = mp.sqrt(2 * mp.pi)
    c = [num[5] / s2p]
    for k in range(5):
        z = mp.mpf(-k)
        c.append(mp.fsum(a * z ** i for i, a in enumerate(num)) / mp.fprod(z + j for j in range(5) if j != k) / s2p)
    return c


def check():
    def rel(a, b):
        return max(abs(mp.mpf(x) / mp.mpf(y) - 1) for x, y in zip(a, b, strict=True))

    print('the closed form against published sets (largest relative difference of a coefficient):')
    print('  Godfrey g = 5, n = 6 (Numerical Recipes, 16 digits):', mp.nstr(rel(coeffs(5, 6), GODFREY_G5), 3))
    print('  CX g = 7, n = 8 (src/cx.js LZ, 17 digits):', mp.nstr(rel(coeffs(7, 8), cx_lz()), 3))
    print('  Boost lanczos6m24, g =', BOOST_6M24_G, '(n = 5):', mp.nstr(rel(coeffs(mp.mpf(BOOST_6M24_G), 5), boost_pf()), 3))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--g', default='2.828125')
    ap.add_argument('--n', type=int, default=5)
    ap.add_argument('-o', '--out')
    ap.add_argument('--dps', type=int, default=40)
    ap.add_argument('--check', action='store_true')
    a = ap.parse_args()
    mp.mp.dps = a.dps
    if a.check:
        check()
    g = mp.mpf(a.g)
    shift = g - mp.mpf(1) / 2
    exact_shift = f32(shift) == shift
    c = coeffs(g, a.n)
    lit = [f32_literal(x) for x in c]
    s2p = mp.sqrt(2 * mp.pi)
    print(f'g = {a.g}, n = {a.n}, g - 1/2 = {mp.nstr(shift, 20)} ({"exact" if exact_shift else "NOT exact"} in float32)')
    for k, x in enumerate(c):
        print(f'  c{k} = {mp.nstr(x, 25)}   float32 {lit[k]}')
    print(f'  c0 - 1 = {mp.nstr(c[0] - 1, 3)}; sqrt(2 pi) float32 {f32_literal(s2p)}')
    sup_e, y_e = sup_line(lambda Z: rel_err_new(c, shift, s2p, Z))
    cf = [f32(x) for x in c]
    sup_f, y_f = sup_line(lambda Z: rel_err_new(cf, f32(shift), f32(s2p), Z))
    gf = [f32(mp.mpf(x)) for x in coeffs(5, 6)]
    sup_h, y_h = sup_line(lambda Z: rel_err_head(gf, f32(s2p), Z))
    print(f'sup on {LINE}:')
    print(f'  exact coefficients {mp.nstr(sup_e, 3)} (Im Z {mp.nstr(y_e, 6)}); float32 literals {mp.nstr(sup_f, 3)} (Im Z {mp.nstr(y_f, 6)})')
    print(f'  the head (Godfrey g = 5, n = 6, its form, float32 literals) {mp.nstr(sup_h, 3)} (Im Z {mp.nstr(y_h, 6)})')
    print(f'GLSL: const float CX_LANCZOS[{a.n + 1}] = float[{a.n + 1}]({", ".join(lit)});')
    if a.out:
        out = {
            'form': FORM, 'generator': f'python3 tools/lanczos_coeffs.py --g {a.g} --n {a.n} -o {a.out}',
            'g': a.g, 'n': a.n, 'shift': mp.nstr(shift, 20), 'shift_exact_in_float32': exact_shift,
            'c': [mp.nstr(x, 25) for x in c], 'float32': lit, 'sqrt_2pi_float32': f32_literal(s2p),
            'sup_line': LINE, 'sup_exact': float(mp.nstr(sup_e, 3)), 'sup_float32': float(mp.nstr(sup_f, 3)),
            'head': 'Godfrey g = 5, n = 6: Gamma(Z) = sqrt(2 pi) / Z (c0 + sum_{k=1..6} c_k / (Z + k)) (Z + 5.5)^(Z + 1/2) e^-(Z + 5.5)',
            'head_sup_float32': float(mp.nstr(sup_h, 3)),
        }
        # the set at Boost's g, rejected on its error: test/t_glsl_lanczos.js's control, which its bar must fail
        gb = mp.mpf(BOOST_6M24_G)
        cb = coeffs(gb, a.n)
        sup_b, _ = sup_line(lambda Z: rel_err_new([f32(x) for x in cb], f32(gb - mp.mpf(1) / 2), f32(s2p), Z))
        out['control'] = {'g': BOOST_6M24_G, 'shift_float32': f32_literal(gb - mp.mpf(1) / 2), 'float32': [f32_literal(x) for x in cb],
                          'sup_float32': float(mp.nstr(sup_b, 3))}
        (ROOT / a.out).write_text(json.dumps(out, indent=1, ensure_ascii=False) + '\n')
        print('wrote', a.out)


if __name__ == '__main__':
    main()
