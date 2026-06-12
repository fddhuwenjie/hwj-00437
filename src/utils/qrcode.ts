const ALPHANUMERIC_CHARSET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:'

function getCharValue(char: string): number {
  return ALPHANUMERIC_CHARSET.indexOf(char)
}

function isAlphanumeric(text: string): boolean {
  for (const char of text) {
    if (getCharValue(char) === -1) {
      return false
    }
  }
  return true
}

function encodeAlphanumeric(text: string): number[] {
  const bits: number[] = []
  for (let i = 0; i < text.length; i += 2) {
    if (i + 1 < text.length) {
      const val = getCharValue(text[i]) * 45 + getCharValue(text[i + 1])
      bits.push(...numberToBits(val, 11))
    } else {
      const val = getCharValue(text[i])
      bits.push(...numberToBits(val, 6))
    }
  }
  return bits
}

function numberToBits(num: number, length: number): number[] {
  const bits: number[] = []
  for (let i = length - 1; i >= 0; i--) {
    bits.push((num >> i) & 1)
  }
  return bits
}

const VERSION1_L_CAPACITY = 25

function addTerminator(bits: number[], totalBits: number): number[] {
  const result = [...bits]
  const terminatorBits = Math.min(4, totalBits - result.length)
  for (let i = 0; i < terminatorBits; i++) {
    result.push(0)
  }
  while (result.length % 8 !== 0) {
    result.push(0)
  }
  return result
}

function padBytes(bits: number[], totalBytes: number): number[] {
  const result = [...bits]
  const padPatterns = [0xec, 0x11]
  let padIndex = 0
  while (result.length < totalBytes * 8) {
    result.push(...numberToBits(padPatterns[padIndex % 2], 8))
    padIndex++
  }
  return result
}

const GALOIS_FIELD_EXP: number[] = []
const GALOIS_FIELD_LOG: number[] = []

function initGaloisField() {
  let x = 1
  for (let i = 0; i < 256; i++) {
    GALOIS_FIELD_EXP[i] = x
    GALOIS_FIELD_LOG[x] = i
    x = (x * 2) ^ (x >= 128 ? 0x11d : 0)
  }
}
initGaloisField()

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0
  return GALOIS_FIELD_EXP[(GALOIS_FIELD_LOG[a] + GALOIS_FIELD_LOG[b]) % 255]
}

function generateErrorCorrection(dataBytes: number[], ecCount: number): number[] {
  const result: number[] = new Array(ecCount).fill(0)
  const generator: number[] = [1]
  
  for (let i = 0; i < ecCount; i++) {
    const genExp = GALOIS_FIELD_EXP[i]
    for (let j = generator.length - 1; j >= 0; j--) {
      generator[j] = gfMul(generator[j], genExp)
      if (j > 0) {
        generator[j] ^= generator[j - 1]
      }
    }
    generator.unshift(0)
  }
  
  for (const byte of dataBytes) {
    const coefficient = byte ^ result.shift()!
    result.push(0)
    if (coefficient !== 0) {
      const logCoeff = GALOIS_FIELD_LOG[coefficient]
      for (let i = 0; i < ecCount; i++) {
        result[i] ^= GALOIS_FIELD_EXP[(logCoeff + GALOIS_FIELD_LOG[generator[i + 1]]) % 255]
      }
    }
  }
  
  return result
}

function bitsToBytes(bits: number[]): number[] {
  const bytes: number[] = []
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0
    for (let j = 0; j < 8 && i + j < bits.length; j++) {
      byte = (byte << 1) | bits[i + j]
    }
    bytes.push(byte)
  }
  return bytes
}

interface ModulePlacement {
  row: number
  col: number
  isFunction: boolean
}

function createFunctionModules(size: number): boolean[][] {
  const modules: boolean[][] = []
  for (let r = 0; r < size; r++) {
    modules.push(new Array(size).fill(false))
  }

  for (let dr = 0; dr < 8; dr++) {
    for (let dc = 0; dc < 8; dc++) {
      const isFinder = (dr < 7 && dc < 7) && (dr === 0 || dr === 6 || dc === 0 || dc === 6) || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)
      const isBorder = dr === 7 || dc === 7
      const val = isFinder || (isBorder && !isFinder) ? (dr < 7 && dc < 7 ? isFinder : false) : false
      
      modules[dr][dc] = isFinder && !(dr === 7 || dc === 7)
      modules[dr][size - 1 - dc] = isFinder && !(dr === 7 || dc === 7)
      modules[size - 1 - dr][dc] = isFinder && !(dr === 7 || dc === 7)
    }
  }

  for (let i = 8; i < size - 8; i++) {
    modules[6][i] = i % 2 === 0
    modules[i][6] = i % 2 === 0
  }

  return modules
}

function placeDataModules(modules: boolean[][], dataBits: number[], size: number) {
  const placed = new Set<string>()
  
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (r < 8 && c < 8) placed.add(`${r},${c}`)
      if (r < 8 && c >= size - 8) placed.add(`${r},${c}`)
      if (r >= size - 8 && c < 8) placed.add(`${r},${c}`)
      if (r === 6 || c === 6) placed.add(`${r},${c}`)
    }
  }

  let bitIndex = 0
  let up = true
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--
    
    for (let i = 0; i < size; i++) {
      const row = up ? size - 1 - i : i
      for (let c = 0; c < 2; c++) {
        const actualCol = col - c
        const key = `${row},${actualCol}`
        if (!placed.has(key) && bitIndex < dataBits.length) {
          modules[row][actualCol] = dataBits[bitIndex] === 1
          placed.add(key)
          bitIndex++
        }
      }
    }
    up = !up
  }
}

function applyMask(modules: boolean[][], maskPattern: number, size: number): boolean[][] {
  const result = modules.map(row => [...row])
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      let mask = false
      switch (maskPattern) {
        case 0: mask = (r + c) % 2 === 0; break
        case 1: mask = r % 2 === 0; break
        case 2: mask = c % 3 === 0; break
        case 3: mask = (r + c) % 3 === 0; break
        case 4: mask = (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0; break
        case 5: mask = ((r * c) % 2) + ((r * c) % 3) === 0; break
        case 6: mask = (((r * c) % 2) + ((r * c) % 3)) % 2 === 0; break
        case 7: mask = (((r + c) % 2) + ((r * c) % 3)) % 2 === 0; break
      }
      
      const isFunction = 
        (r < 8 && c < 8) ||
        (r < 8 && c >= size - 8) ||
        (r >= size - 8 && c < 8) ||
        r === 6 || c === 6
      
      if (!isFunction && mask) {
        result[r][c] = !result[r][c]
      }
    }
  }
  return result
}

function addFormatInfo(modules: boolean[][], ecLevel: number, maskPattern: number, size: number) {
  const formatData = (ecLevel << 3) | maskPattern
  const generator = 0x537
  let formatBits = formatData << 10
  
  for (let i = 14; i >= 10; i--) {
    if ((formatBits >> i) & 1) {
      formatBits ^= generator << (i - 10)
    }
  }
  
  const finalFormat = ((formatData << 10) | formatBits) ^ 0x5412
  const formatBitsArr: number[] = []
  for (let i = 14; i >= 0; i--) {
    formatBitsArr.push((finalFormat >> i) & 1)
  }

  for (let i = 0; i <= 8; i++) {
    if (i === 6) continue
    modules[8][i < 6 ? i : i + 1] = formatBitsArr[i] === 1
  }
  for (let i = 0; i <= 6; i++) {
    modules[8 - i - 1][8] = formatBitsArr[i] === 1
  }

  for (let i = 0; i <= 7; i++) {
    modules[size - 1 - i][8] = formatBitsArr[i] === 1
  }
  for (let i = 0; i < 8; i++) {
    modules[8][size - 1 - i] = formatBitsArr[14 - i] === 1
  }
  
  modules[size - 8][8] = true
}

export function generateQRMatrix(text: string): boolean[][] {
  if (!isAlphanumeric(text)) {
    throw new Error('仅支持数字和大写字母')
  }

  const size = 21
  const totalDataBytes = VERSION1_L_CAPACITY
  const ecBytes = 7

  const modeIndicator = [0, 0, 1, 0]
  const charCount = numberToBits(text.length, 9)
  const dataBits = encodeAlphanumeric(text)
  
  let allBits = [...modeIndicator, ...charCount, ...dataBits]
  allBits = addTerminator(allBits, totalDataBytes * 8)
  allBits = padBytes(allBits, totalDataBytes)

  const dataBytes = bitsToBytes(allBits)
  const ecData = generateErrorCorrection(dataBytes.slice(0, totalDataBytes), ecBytes)
  
  const finalBits: number[] = []
  for (const byte of [...dataBytes.slice(0, totalDataBytes), ...ecData]) {
    finalBits.push(...numberToBits(byte, 8))
  }

  let modules = createFunctionModules(size)
  placeDataModules(modules, finalBits, size)
  modules = applyMask(modules, 0, size)
  addFormatInfo(modules, 1, 0, size)

  return modules
}

export function drawQRCode(canvas: HTMLCanvasElement, text: string, size: number = 200, margin: number = 8) {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas context not available')

  const modules = generateQRMatrix(text)
  const moduleSize = Math.floor((size - 2 * margin) / modules.length)
  const actualSize = moduleSize * modules.length + 2 * margin

  canvas.width = size
  canvas.height = size

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, size, size)

  ctx.fillStyle = '#000000'
  const offset = Math.floor((size - actualSize) / 2) + margin

  for (let r = 0; r < modules.length; r++) {
    for (let c = 0; c < modules[r].length; c++) {
      if (modules[r][c]) {
        ctx.fillRect(
          offset + c * moduleSize,
          offset + r * moduleSize,
          moduleSize,
          moduleSize
        )
      }
    }
  }
}

export function getQRDataURL(text: string, size: number = 200): string {
  const canvas = document.createElement('canvas')
  drawQRCode(canvas, text, size)
  return canvas.toDataURL('image/png')
}
