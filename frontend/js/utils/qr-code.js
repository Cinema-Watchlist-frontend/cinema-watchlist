(function (root) {
  const VERSIONS = [
    { size: 21, dataCodewords: 19, errorCodewords: 7, alignment: [] },
    { size: 25, dataCodewords: 34, errorCodewords: 10, alignment: [6, 18] },
    { size: 29, dataCodewords: 55, errorCodewords: 15, alignment: [6, 22] },
    { size: 33, dataCodewords: 80, errorCodewords: 20, alignment: [6, 26] },
    { size: 37, dataCodewords: 108, errorCodewords: 26, alignment: [6, 30] }
  ];

  function multiply(left, right) {
    let result = 0;
    while (right) {
      if (right & 1) result ^= left;
      left <<= 1;
      if (left & 0x100) left ^= 0x11d;
      right >>>= 1;
    }
    return result;
  }

  function createCodewords(value, version) {
    const bytes = Array.from(new TextEncoder().encode(value));
    const { dataCodewords, errorCodewords } = version;
    if (bytes.length > dataCodewords - 2) throw new Error("Ticket link is too long to encode as a QR code.");
    const bits = [];
    const appendBits = (number, count) => {
      for (let index = count - 1; index >= 0; index--) bits.push((number >>> index) & 1);
    };
    appendBits(4, 4);
    appendBits(bytes.length, 8);
    bytes.forEach(byte => appendBits(byte, 8));
    appendBits(0, Math.min(4, dataCodewords * 8 - bits.length));
    while (bits.length % 8) bits.push(0);

    const data = [];
    for (let index = 0; index < bits.length; index += 8) {
      data.push(bits.slice(index, index + 8).reduce((byte, bit) => (byte << 1) | bit, 0));
    }
    for (let pad = 0; data.length < dataCodewords; pad++) data.push(pad % 2 ? 0x11 : 0xec);

    let generator = [1];
    for (let rootIndex = 0; rootIndex < errorCodewords; rootIndex++) {
      const next = Array(generator.length + 1).fill(0);
      generator.forEach((coefficient, index) => {
        next[index] ^= coefficient;
        next[index + 1] ^= multiply(coefficient, 1 << rootIndex);
      });
      generator = next;
    }
    const remainder = data.concat(Array(errorCodewords).fill(0));
    for (let index = 0; index < dataCodewords; index++) {
      const factor = remainder[index];
      if (factor) generator.forEach((coefficient, offset) => {
        remainder[index + offset] ^= multiply(coefficient, factor);
      });
    }
    return data.concat(remainder.slice(dataCodewords));
  }

  function createMatrix(value) {
    const bytes = new TextEncoder().encode(value);
    const version = VERSIONS.find(item => bytes.length <= item.dataCodewords - 2);
    if (!version) throw new Error("Ticket link is too long to encode as a QR code.");
    const { size } = version;
    const codewords = createCodewords(value, version);
    const matrix = Array.from({ length: size }, () => Array(size).fill(false));
    const reserved = Array.from({ length: size }, () => Array(size).fill(false));
    const setFunction = (row, column, dark) => {
      if (row < 0 || row >= size || column < 0 || column >= size) return;
      matrix[row][column] = dark;
      reserved[row][column] = true;
    };

    const addFinder = (top, left) => {
      for (let row = -1; row <= 7; row++) {
        for (let column = -1; column <= 7; column++) {
          const distance = Math.max(Math.abs(row - 3), Math.abs(column - 3));
          setFunction(top + row, left + column, distance !== 2 && distance <= 3);
        }
      }
    };
    addFinder(0, 0);
    addFinder(0, size - 7);
    addFinder(size - 7, 0);

    for (const row of version.alignment) {
      for (const column of version.alignment) {
        if (reserved[row][column]) continue;
        for (let vertical = -2; vertical <= 2; vertical++) {
          for (let horizontal = -2; horizontal <= 2; horizontal++) {
            setFunction(
              row + vertical,
              column + horizontal,
              Math.max(Math.abs(vertical), Math.abs(horizontal)) !== 1
            );
          }
        }
      }
    }

    for (let index = 8; index < size - 8; index++) {
      setFunction(6, index, index % 2 === 0);
      setFunction(index, 6, index % 2 === 0);
    }

    for (let index = 0; index <= 5; index++) setFunction(8, index, false);
    setFunction(8, 7, false);
    setFunction(8, 8, false);
    setFunction(7, 8, false);
    for (let index = 9; index < 15; index++) setFunction(14 - index, 8, false);
    for (let index = 0; index < 8; index++) setFunction(8, size - 1 - index, false);
    for (let index = 8; index < 15; index++) setFunction(size - 15 + index, 8, false);
    setFunction(size - 8, 8, false);

    let bitIndex = 0;
    let upward = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right--;
      for (let vertical = 0; vertical < size; vertical++) {
        const row = upward ? size - 1 - vertical : vertical;
        for (let offset = 0; offset < 2; offset++) {
          const column = right - offset;
          if (reserved[row][column]) continue;
          const codeword = codewords[Math.floor(bitIndex / 8)] || 0;
          const bit = bitIndex < codewords.length * 8
            ? (codeword >>> (7 - bitIndex % 8)) & 1
            : 0;
          matrix[row][column] = Boolean(bit ^ ((row + column) % 2 === 0 ? 1 : 0));
          bitIndex++;
        }
      }
      upward = !upward;
    }

    const formatData = 1 << 3;
    let formatRemainder = formatData << 10;
    for (let bit = 14; bit >= 10; bit--) {
      if ((formatRemainder >>> bit) & 1) formatRemainder ^= 0x537 << (bit - 10);
    }
    const format = ((formatData << 10) | formatRemainder) ^ 0x5412;
    const formatBit = index => ((format >>> index) & 1) !== 0;
    for (let index = 0; index <= 5; index++) setFunction(8, index, formatBit(index));
    setFunction(8, 7, formatBit(6));
    setFunction(8, 8, formatBit(7));
    setFunction(7, 8, formatBit(8));
    for (let index = 9; index < 15; index++) setFunction(14 - index, 8, formatBit(index));
    for (let index = 0; index < 8; index++) setFunction(8, size - 1 - index, formatBit(index));
    for (let index = 8; index < 15; index++) setFunction(size - 15 + index, 8, formatBit(index));
    setFunction(size - 8, 8, true);
    return matrix;
  }

  function toDataUrl(value) {
    const matrix = createMatrix(String(value));
    const size = matrix.length;
    const quietZone = 4;
    const path = [];
    matrix.forEach((row, y) => row.forEach((dark, x) => {
      if (dark) path.push(`M${x + quietZone},${y + quietZone}h1v1h-1z`);
    }));
    const dimension = size + quietZone * 2;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dimension} ${dimension}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${dimension}v${dimension}H0z"/><path fill="#000" d="${path.join("")}"/></svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
  }

  const qrCode = { toDataUrl };
  if (root) root.QRCode = Object.assign(root.QRCode || {}, qrCode);
  if (typeof module !== "undefined" && module.exports) module.exports = qrCode;
})(typeof window !== "undefined" ? window : null);
