
import Holiday from "../models/Holiday.js";
import Brand from "../models/Brand.js";

export const getHolidays = async (req, res) => {
  try {
    const holidays = await Holiday.find()
      .populate("brandId", "name")
      .sort({ date: 1 });

    res.json({
      count: holidays.length,
      holidays
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch holidays.",
      error: error.message
    });
  }
};

export const createHoliday = async (req, res) => {
  try {
    const { name, date, description, brandId, status } = req.body;

    if (!name || !date) {
      return res.status(400).json({
        message: "Holiday name and date are required."
      });
    }

    if (brandId) {
      const brand = await Brand.findById(brandId);

      if (!brand) {
        return res.status(404).json({
          message: "Brand not found."
        });
      }
    }

  const holiday = await Holiday.create({
  name,
  date,
  description,
  scope: brandId ? "brand" : "global",
  brandId: brandId || null,
  status: status || "active"
});

    res.status(201).json({
      message: "Holiday created successfully.",
      holiday
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to create holiday.",
      error: error.message
    });
  }
};

export const deleteHoliday = async (req, res) => {
  try {
    const holiday = await Holiday.findByIdAndDelete(req.params.id);

    if (!holiday) {
      return res.status(404).json({
        message: "Holiday not found."
      });
    }

    res.json({
      message: "Holiday deleted successfully."
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to delete holiday.",
      error: error.message
    });
  }
};
