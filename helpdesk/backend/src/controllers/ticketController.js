const asyncHandler = require('../utils/asyncHandler');
const ticketService = require('../services/ticketService');
const commentService = require('../services/commentService');
const activityService = require('../services/activityService');

exports.create = asyncHandler(async (req, res) => {
  const ticket = await ticketService.createTicket(req.user, req.body);
  res.status(201).json({ success: true, data: ticket });
});

exports.list = asyncHandler(async (req, res) => {
  const { data, meta } = await ticketService.listTickets(req.user, req.query);
  res.json({ success: true, data, meta });
});

exports.getOne = asyncHandler(async (req, res) => {
  const ticket = await ticketService.getTicket(req.user, req.params.id);
  res.json({ success: true, data: ticket });
});

exports.update = asyncHandler(async (req, res) => {
  const ticket = await ticketService.updateTicket(req.user, req.params.id, req.body);
  res.json({ success: true, data: ticket });
});

exports.remove = asyncHandler(async (req, res) => {
  await ticketService.deleteTicket(req.user, req.params.id);
  res.status(204).send();
});

exports.listComments = asyncHandler(async (req, res) => {
  const { data, meta } = await commentService.listComments(req.user, req.params.id, req.query);
  res.json({ success: true, data, meta });
});

exports.addComment = asyncHandler(async (req, res) => {
  const comment = await commentService.addComment(req.user, req.params.id, req.body);
  res.status(201).json({ success: true, data: comment });
});

exports.listActivity = asyncHandler(async (req, res) => {
  const { data, meta } = await activityService.listForTicket(req.user, req.params.id, req.query);
  res.json({ success: true, data, meta });
});
