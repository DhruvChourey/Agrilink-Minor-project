import * as listings from '../services/listings.js'

export async function advisory(req, res) {
  res.json(await listings.advisory(req.user, req.filters))
}

export async function list(req, res) {
  res.json({ listings: await listings.listListings(req.user, req.filters) })
}

export async function create(req, res) {
  res.status(201).json(await listings.createListing(req.user, req.body))
}

export async function get(req, res) {
  res.json(await listings.getListing(req.user, req.params.id))
}

export async function update(req, res) {
  res.json({ listing: await listings.updateListing(req.user, req.params.id, req.body) })
}

export async function bid(req, res) {
  res.status(201).json({ bid: await listings.placeBid(req.user, req.params.id, req.body) })
}

export async function accept(req, res) {
  res.status(201).json({ order: await listings.acceptBid(req.user, req.params.id, req.params.bidId) })
}
