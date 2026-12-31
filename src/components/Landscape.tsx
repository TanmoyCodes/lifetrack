import { memo } from 'react'
// A layered landscape with deterministic tree placement and a moving sun.
function forest(
  seed: number,
  n: number,
  left: number,
  right: number,
  floor: (x: number) => number,
  height: number,
  color: string,
) {
  let d = ''
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (let i = 0; i < n; i++) {
    const x = Math.floor(left + (right - left) * random()),
      y = Math.floor(floor(x))
    const h = Math.ceil(height * (0.25 + 0.8 * random())),
      w = h * 0.19
    d += 'M' + x + ' ' + (y - h)
    for (const s of [1, -1]) {
      const pt = (a: number, b: number) =>
        'L' + Math.round(x + s * w * a) + ' ' + Math.round(y - h + h * b)
      d +=
        s === 1
          ? pt(0.5, 0.46) +
            pt(0.22, 0.41) +
            pt(0.77, 0.7) +
            pt(0.37, 0.62) +
            pt(1, 0.94) +
            pt(0.1, 0.88) +
            pt(0.1, 1)
          : pt(0.1, 1) +
            pt(0.1, 0.88) +
            pt(1, 0.94) +
            pt(0.37, 0.62) +
            pt(0.77, 0.7) +
            pt(0.22, 0.41) +
            pt(0.5, 0.46) +
            'Z'
    }
  }
  return <path fill={color} d={d} />
}
export default memo(function Landscape({ hour }: { hour: number }) {
  const night = hour < 5 || hour > 19
  return (
    <svg
      aria-hidden="true"
      className="landscape"
      viewBox="0 0 880 220"
      preserveAspectRatio="xMaxYMid slice"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor={night ? '#799dba' : '#a9dcd5'} />
          <stop offset=".7" stopColor="#fff1cc" />
        </linearGradient>
        <linearGradient id="water" x2=".25" y2="1">
          <stop stopColor="#ffe6ae" />
          <stop offset="1" stopColor="#72c8b9" />
        </linearGradient>
      </defs>
      <path fill="url(#sky)" d="M0 0H880V220H0Z" />
      <circle
        cx="597"
        cy={night ? 60 : 70 + Math.abs(hour - 12) * 3}
        r="36"
        fill={night ? '#f8ffff' : '#ffda80'}
      />
      <path
        fill="#ffffea"
        opacity=".72"
        d="M382 69q27-3 43-11q26-12 47 3l40 7zm270-19q24-5 40-11q19-9 47 5l65 6zm-130 44l115-4 23 4z"
      />
      <path
        fill="#96c8b6"
        d="M0 91L194 72 310 87 360 62 447 103 473 98 514 112 576 99 624 120 725 70 780 81 870 32 900 110V220H0Z"
      />
      <path fill="#68ae9d" d="M0 126L220 87Q279 60 369 103T541 137Q630 142 693 105T897 66V220H0Z" />
      <path fill="#438f83" d="M0 143Q182 88 308 109T547 151L625 154Q736 114 888 80V220H0Z" />
      {forest(3, 75, 688, 904, (x) => 146 - (x - 688) * 0.31, 23, '#3a8879')}
      <path fill="#377f6f" d="M635 159L890 78V220H650Z" />
      <path fill="url(#water)" d="M0 153H799V220H0Z" />
      <path
        fill="#fffae1"
        opacity=".86"
        d="M554 154h79l-48 2 27 2-71 1 52 1-32 3 73 1-67 3 31 2-89 4 54-5-24-1 34-4-35-1 42-5zM404 181h110l-77 2zm195 4h60l-50 1zm-55 10h75l-98 2z"
      />
      <path fill="#2b7969" d="M0 83Q345 98 460 151L537 158Q432 168 183 160H0Z" />
      {forest(96, 90, 282, 485, (x) => 113 + (x - 282) * 0.235, 30, '#2b7969')}
      <path fill="#215f55" d="M600 174Q732 156 765 144L900 98V220H728L685 183Z" />
      {forest(18, 76, 678, 900, (x) => 173 - (x - 678) * 0.295, 51, '#215f55')}
      <path fill="#164d45" d="M879 129Q799 181 650 204L553 220H900V125Z" />
      {forest(11, 50, 713, 900, (x) => 203 - (x - 713) * 0.33, 105, '#164d45')}
      <path fill="#1c6252" d="M0 109L310 166Q357 173 469 202L534 220H0Z" />
      {forest(41, 48, 270, 461, (x) => 166 + (x - 280) * 0.22, 50, '#1c6252')}
      <g stroke="#24564c" strokeWidth="2" strokeLinecap="round" fill="none">
        <path d="M479 44q8 0 12 7 1-8 11-11m20 23q6-1 9 4 2-6 8-7m-89 28q5-1 8 4 2-5 8-6" />
      </g>
    </svg>
  )
})
