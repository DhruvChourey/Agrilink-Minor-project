import * as auth from '../services/auth.js'

const session = (user) => ({ token: auth.signToken(user), user })

export async function register(req, res) {
  res.status(201).json(session(await auth.register(req.body)))
}

export async function login(req, res) {
  res.json(session(await auth.login(req.body)))
}

export function me(req, res) {
  res.json({ user: req.user })
}

export async function updateMe(req, res) {
  res.json({ user: await auth.updateProfile(req.user, req.body) })
}
