const mongoose = require("mongoose");

// Product changelog / release notes. Admin publishes versions; tenants see
// "What's new". Ordered by releaseDate.
const changelogSchema = new mongoose.Schema(
  {
    version: { type: String, required: true, trim: true }, // e.g. "1.4"
    title: { type: String, default: "" },
    // Individual change lines, each tagged for colour-coding.
    items: {
      type: [
        {
          text: { type: String, default: "" },
          tag: { type: String, enum: ["new", "improved", "fixed"], default: "new" },
          _id: false,
        },
      ],
      default: [],
    },
    releaseDate: { type: Date, default: Date.now },
    published: { type: Boolean, default: true, index: true },
    createdBy: { type: String, default: "" },
  },
  { timestamps: true }
);

changelogSchema.index({ releaseDate: -1 });

module.exports = mongoose.model("Changelog", changelogSchema);
