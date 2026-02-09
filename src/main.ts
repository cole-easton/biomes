import { makeNoise2D } from 'open-simplex-noise';
import type { Noise2D } from 'open-simplex-noise/lib/2d';

/**
 * Creates a composite 2D noise function using multiple octaves of OpenSimplex noise.
 *
 * Each octave increases in frequency and decreases in amplitude based on the given scaling factors.
 * The final output is normalized to fall within the range [0, 1].
 *
 * @param numOctaves - The number of noise layers (octaves) to combine.
 * @param freqFactor - The factor by which frequency increases for each successive octave (default: 2).
 * @param ampFactor - The factor by which amplitude decreases for each successive octave (default: 0.5).
 * @param baseFreq - The frequency used for the first (base) octave (default: 1).
 *
 * @returns A `Noise2D` function that takes `(x, y)` coordinates and returns a normalized noise value between 0 and 1.
 */
function getOctaves(numOctaves: number, freqFactor: number = 2, ampFactor: number = 0.5, baseFreq: number = 1): Noise2D {
    const layers = new Array(numOctaves).fill(0).map((_, i) => makeNoise2D(Date.now() + i));

    return function (x: number, y: number): number {
        let result = 0;
        let freq = baseFreq;
        let amp = 1;
        let ampTotal = amp;
        for (let i = 0; i < numOctaves; i++) {
            const layer = layers[i];
            if (layer) {
                result += amp * layer(x * freq, y * freq);
            }
            else {
                throw new Error(`Missing noise layer at index ${i}`);
            }
            freq *= freqFactor;
            amp *= ampFactor;
            ampTotal += amp;
        }
        return result / ampTotal;
    }
}

/**
 * Applies a contrast adjustment to a noise value in the range [-1, 1].
 *
 * This function scales the input value by a contrast factor and clamps the result to the original range.
 * It is intended for use with adjacent or related noise outputs using a consistent contrast value.
 *
 * @param value - The noise value to adjust, expected to be in the range [-1, 1].
 * @param contrast - The contrast factor:
 *   - 1 leaves the input unchanged,
 *   - < 1 reduces contrast (flattens values),
 *   - > 1 increases contrast (sharpens values).
 *
 * @returns The adjusted noise value, clamped to the range [-1, 1].
 */
function addContrast(value: number, contrast: number): number {
    return Math.min(Math.max(value * contrast, -1), 1);
}

function squaredDistance(a: number[], b: number[]): number {
    return a.reduce((sum, ai, i) => sum + (ai - b[i]) ** 2, 0);
}

function hueToRGB(hue: number): [number, number, number] {
    const f = (n: number): number => {
        const k = (n + hue / 60) % 6;
        return 1 - Math.max(0, Math.min(k, 4 - k, 1));
    }
    return [f(5), f(3), f(1)]
}

const canvas = document.querySelector("canvas")! as HTMLCanvasElement;
const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;

const [width, height] = [canvas.width, canvas.height];

const numDimensions = 3;
const numBiomes = 6;

const layers = new Array(numDimensions).fill(0).map(_ => getOctaves(4));

const biomeCentroids = new Array(numBiomes).fill(0).map(_ => new Array(numDimensions).fill(0).map(_ => 2 * Math.random() - 1));
console.log(biomeCentroids);

const imageData = ctx.createImageData(width, height);

const contrast = 1.5;

for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
        const i = (x + y * width) * 4;
        const point = Array.from({ length: numDimensions }).map((_, j) => layers[j](x / width, y / width));
        const minIndex = Array.from({ length: numBiomes }).map((_, j) => j).reduce((minIndex, currentIndex) => squaredDistance(biomeCentroids[currentIndex]!, point) < squaredDistance(biomeCentroids[minIndex], point) ? currentIndex : minIndex);
        const hue = 360 * minIndex / numBiomes;
        const [r, g, b] = hueToRGB(hue);
        imageData.data[i] = r*255;
        imageData.data[i + 1] = g*255;
        imageData.data[i + 2] = b*255;
        imageData.data[i + 3] = 255;
    }
}
ctx.putImageData(imageData, 0, 0);
