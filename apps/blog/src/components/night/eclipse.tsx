// The moon occupies (819,85)–(1175,441) in the 1586×992 abbey engraving.
// Trace the roof in that 356px square. The final two subpaths let the
// eclipse pass behind the open arches as well as between the pinnacles.
const sky = `
  M0 0 H356 V50 L343 69 340 85 337 94 335 89 332 107
  328 126 326 123 324 152 320 161 318 148 314 124 310 148
  308 152 310 166 305 171 308 174 308 207 302 217 299 198
  296 215 292 213 290 205 288 193 286 177 283 196 281 211
  279 187 275 146 272 188 269 226 266 222 264 235 266 261
  262 263 260 256 259 267 248 270 246 257 245 271 235 273
  232 247 229 240 224 202 220 242 215 246 213 258 214 274
  210 275 209 278 211 281 211 298 208 304 208 331 202 337
  200 327 197 342 191 344 189 327 185 301 180 335 177 343
  176 356 H0 Z
  M235 301 Q235 290 240 286 Q244 289 243 303 V330 L235 335 Z
  M250 295 Q250 287 255 282 Q260 285 258 299 L255 310 250 329 Z
`;

const eye = "M44 100Q99 44 156 100Q99 156 44 100Z";

export function Eclipse() {
  return (
    <>
      {/* Keep both masks stationary as the shadow moves and the pupil follows the pointer. */}
      <svg width="0" height="0" aria-hidden="true">
        <defs>
          <clipPath id="lunar-sky" clipPathUnits="objectBoundingBox">
            <path transform={`scale(${1 / 356})`} d={sky} clipRule="evenodd" />
          </clipPath>
          <clipPath id="eyelids">
            <path d={eye} />
          </clipPath>
        </defs>
      </svg>
      <span className="umbra" aria-hidden="true">
        <svg viewBox="0 0 200 200" fill="none" stroke="currentColor">
          <circle cx="100" cy="100" r="92" strokeDasharray="1 5" strokeWidth="3" />
          <circle cx="100" cy="100" r="84" strokeWidth=".4" />
          {/* The lower spires sit to the right of the lunar center. */}
          <g transform="translate(92 88) scale(.92) translate(-100 -100)">
            <path d="M100 36V59M100 142V170M37 100H32M163 100H168M100 28l2 4-2 4-2-4Z" />
            {Array.from({ length: 17 }, (_, i) => (
              <path
                key={i}
                d="M100 58V46M100 142V152"
                transform={`translate(100 100) scale(1.26 1) rotate(${(i - 8) * 9}) translate(-100 -100)`}
                strokeWidth=".55"
              />
            ))}
            <path d="M40 98Q99 32 160 98 M50 114Q99 160 150 114" />
            <g clipPath="url(#eyelids)">
              <g className="iris">
                <circle cx="100" cy="100" r="22" fill="currentColor" />
                <circle
                  cx="100"
                  cy="100"
                  r="18"
                  stroke="black"
                  strokeDasharray="1 2"
                  strokeWidth="6"
                />
                <path d="M100 79Q87 100 100 121Q113 100 100 79" fill="black" />
              </g>
            </g>
            <path d={eye} />
          </g>
        </svg>
      </span>
    </>
  );
}
