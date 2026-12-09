const { User, Commerce } = require('../models');
const { ApiError, asyncHandler } = require('../utils/http');
const { saveImage, removeImage } = require('../utils/images');
const { userDto, commerceDto } = require('../utils/presenters');

async function profileOf(user) {
  const dto = userDto(user);
  if (user.role === 'Commerce') {
    const c = await Commerce.findOne({ user: user._id }).populate('commerceType', 'name');
    dto.commerce = c ? commerceDto(c) : null;
  }
  if (user.role === 'Delivery') dto.isAvailable = user.isAvailable;
  return dto;
}

exports.me = asyncHandler(async (req, res) => res.json(await profileOf(req.user)));

exports.update = asyncHandler(async (req, res) => {
  const u = req.user;
  const b = req.body;
  if (u.role === 'Commerce') {
    const commerce = await Commerce.findOne({ user: u._id });
    if (!commerce) throw new ApiError(404, 'Commerce profile not found');
    if (b.email && b.email.toLowerCase() !== u.email) {
      if (await User.exists({ email: b.email.toLowerCase(), _id: { $ne: u._id } })) throw new ApiError(409, 'email already exists');
      u.email = b.email.toLowerCase();
    }
    if (b.phone) { commerce.phone = b.phone; u.phone = b.phone; }
    if (b.openingTime) commerce.openingTime = b.openingTime;
    if (b.closingTime) commerce.closingTime = b.closingTime;
    if (req.file) { const old = commerce.logo; commerce.logo = await saveImage(req.file); await removeImage(old); }
    await Promise.all([u.save(), commerce.save()]);
  } else {
    if (u.isDefaultAdmin) throw new ApiError(403, 'The default administrator cannot be modified');
    for (const f of ['firstName', 'lastName', 'phone']) if (b[f]) u[f] = b[f];
    if (req.file) { const old = u.profileImage; u.profileImage = await saveImage(req.file); await removeImage(old); }
    await u.save();
  }
  res.json(await profileOf(u));
});
