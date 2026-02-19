const Jimp = require('jimp');

function variance(values) {
  if (!values.length) return 0;
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  const sq = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length;
  return sq;
}

async function checkBlur(req, res) {
  const { image } = req.body;
  const base64 = image?.base64;
  const mimeType = String(image?.mimeType || '').toLowerCase();

  if (!base64) {
    return res.status(400).json({ message: 'image.base64 is required' });
  }

  if (mimeType.includes('pdf')) {
    return res.status(400).json({ message: 'Blur check supports image files only' });
  }

  const buffer = Buffer.from(base64, 'base64');
  const img = await Jimp.read(buffer);
  img.resize(900, Jimp.AUTO).greyscale();

  const lap = img.clone().convolute([
    [0, 1, 0],
    [1, -4, 1],
    [0, 1, 0],
  ]);

  const values = [];
  lap.scan(0, 0, lap.bitmap.width, lap.bitmap.height, function scan(_x, _y, idx) {
    values.push(this.bitmap.data[idx]);
  });

  const blurScore = Number(variance(values).toFixed(2));
  const threshold = 140;
  const isBlurry = blurScore < threshold;

  return res.json({
    isBlurry,
    blurScore,
    threshold,
    message: isBlurry
      ? 'Image appears blurry. Retake with better focus and lighting.'
      : 'Image sharpness looks acceptable.',
  });
}

module.exports = { checkBlur };
