const { S3Client } = require("@aws-sdk/client-s3");

// Same bucket + region defaults as mainstaredge (middlewares/upload.js and
// config/s3.js), so designs land in the same S3 bucket once credentials exist.
const DEFAULT_BUCKET = "staredge-product-bucket";
const DEFAULT_REGION = "us-east-1";

// S3 is optional: when AWS credentials are absent (e.g. local dev) the app
// falls back to storing the design in MongoDB only. `s3Enabled()` gates every
// S3 call so nothing breaks without credentials. Bucket/region have mainstaredge
// defaults, so only the access key + secret are required to switch S3 on.
function s3Enabled() {
  return Boolean(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY);
}

let _client = null;
function getS3Client() {
  if (!s3Enabled()) return null;
  if (!_client) {
    _client = new S3Client({
      region: process.env.AWS_REGION || DEFAULT_REGION,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      },
    });
  }
  return _client;
}

function bucketName() {
  return process.env.AWS_BUCKET_NAME || DEFAULT_BUCKET;
}

module.exports = { getS3Client, s3Enabled, bucketName, DEFAULT_REGION };
