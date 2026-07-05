const { PutObjectCommand, GetObjectCommand } = require("@aws-sdk/client-s3");
const { getS3Client, s3Enabled, bucketName } = require("../config/s3");

// Stable, per-project key so re-saving a design overwrites the same object
// (one design file per project) instead of accumulating versions.
function designKeyFor(ownerId, projectId) {
  return `designs/${ownerId}/${projectId}.json`;
}

function publicUrlFor(key) {
  const region = process.env.AWS_REGION || "us-east-1";
  return `https://${bucketName()}.s3.${region}.amazonaws.com/${key}`;
}

/**
 * Upload the full design object to S3 as JSON. Returns { key, url } on success,
 * or null when S3 isn't configured (caller keeps the Mongo mirror only).
 */
async function saveDesignToS3(ownerId, projectId, design) {
  const client = getS3Client();
  if (!client) return null;

  const key = designKeyFor(ownerId, projectId);
  await client.send(
    new PutObjectCommand({
      Bucket: bucketName(),
      Key: key,
      Body: JSON.stringify(design),
      ContentType: "application/json",
    })
  );
  return { key, url: publicUrlFor(key) };
}

/**
 * Fetch and parse the design JSON from S3. Returns the object, or null when S3
 * isn't configured or the fetch/parse fails (caller falls back to Mongo).
 */
async function loadDesignFromS3(key) {
  const client = getS3Client();
  if (!client || !key) return null;
  try {
    const res = await client.send(
      new GetObjectCommand({ Bucket: bucketName(), Key: key })
    );
    const body = await res.Body.transformToString();
    return JSON.parse(body);
  } catch (err) {
    console.error("[designStore] S3 load failed:", err.message);
    return null;
  }
}

module.exports = { saveDesignToS3, loadDesignFromS3, s3Enabled };
