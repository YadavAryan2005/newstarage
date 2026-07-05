require("dotenv").config();
const connectDB = require("./config/db");
const Project = require("./models/Project");

const SAMPLE = [
  {
    projectName: "Mehta Residence Rooftop",
    contactName: "Rahul Mehta",
    contactPhone: "9820012345",
    contactEmail: "rahul.mehta@example.com",
    city: "Pune",
    state: "Maharashtra",
    propertyType: "Residential",
    capacityKw: 7.2,
    monthlyBill: "8500",
    interactionStatus: "Won",
    projectStatus: "Design & Approval",
  },
  {
    projectName: "Sunrise Textiles Shed",
    contactName: "Anjali Verma",
    contactPhone: "9900087654",
    contactEmail: "anjali@sunrisetextiles.in",
    city: "Surat",
    state: "Gujarat",
    propertyType: "Industrial",
    capacityKw: 110,
    monthlyBill: "145000",
    interactionStatus: "Proposal Sent",
  },
  {
    projectName: "Green Mall Carport",
    contactName: "Imran Shaikh",
    contactPhone: "9012345678",
    city: "Hyderabad",
    state: "Telangana",
    propertyType: "Commercial",
    capacityKw: 45,
    monthlyBill: "62000",
    interactionStatus: "New",
  },
];

async function run() {
  await connectDB();
  const ownerId = "demo-epc";
  const count = await Project.countDocuments({ ownerId });
  if (count > 0) {
    console.log(`[seed] ${count} project(s) already exist for ${ownerId}; skipping.`);
  } else {
    await Project.insertMany(SAMPLE.map((p) => ({ ...p, ownerId })));
    console.log(`[seed] inserted ${SAMPLE.length} sample projects for ${ownerId}.`);
  }
  process.exit(0);
}

run();
