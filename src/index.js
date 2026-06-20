const express = require('express')
const { PrismaClient } = require('@prisma/client')

const passport = require('passport')
const GoogleStrategy = require('passport-google-oauth20').Strategy
const session = require('express-session')

const app = express()
const prisma = new PrismaClient()

// Configuration de la session
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false
}))

app.use(passport.initialize())
app.use(passport.session())

// Stratégie Google OAuth
passport.use(new GoogleStrategy({
  clientID: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: "http://localhost:3000/auth/google/callback"
}, async (accessToken, refreshToken, profile, done) => {
  try {
    const user = await prisma.user.upsert({
      where: { googleId: profile.id },
      update: {
        name: profile.displayName,
        email: profile.emails[0].value,
        photo: profile.photos[0].value
      },
      create: {
        googleId: profile.id,
        name: profile.displayName,
        email: profile.emails[0].value,
        photo: profile.photos[0].value
      }
    })
    done(null, user)
  } catch (err) {
    done(err, null)
  }
}))

passport.serializeUser((user, done) => done(null, user))
passport.deserializeUser((user, done) => done(null, user))

// Routes d'authentification
app.get('/auth/google', passport.authenticate('google', { scope: ['profile', 'email'] }))

app.get('/auth/google/callback', 
  passport.authenticate('google', { failureRedirect: '/login.html' }),
  (req, res) => {
    res.redirect('/index.html')
  }
)

app.get('/auth/user', (req, res) => {
  res.json(req.user || null)
})

app.get('/auth/logout', (req, res) => {
  req.logout(() => {
    res.redirect('/landing.html')
  })
})
app.get('/', (req, res) => {
  res.redirect('/landing.html')
})

// Middleware protection
function isAuthenticated(req, res, next) {
  if (req.isAuthenticated()) return next()
  res.redirect('/login.html')
}

// Protéger index.html
app.get('/index.html', isAuthenticated, (req, res) => {
  res.sendFile(require('path').join(__dirname, '../public/index.html'))
})

app.use(express.json())
app.use(express.static('public'))

// GET tous les étudiants (seulement ceux de l'utilisateur connecté)
app.get('/students', async (req, res) => {
  try {
    const students = await prisma.student.findMany({
      where: { userId: req.user.id }
    })
    res.json(students)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// GET un étudiant
app.get('/students/:id', async (req, res) => {
  try {
    const student = await prisma.student.findFirst({
      where: { id: parseInt(req.params.id), userId: req.user.id }
    })
    res.json(student)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// POST créer un étudiant
app.post('/students', async (req, res) => {
  try {
    const { nom, prenom, dateNaiss, email, telephone, filiere, niveau, notes } = req.body
    if (!nom || !prenom || !email || !filiere || !niveau) {
      return res.status(400).json({ error: 'Champs obligatoires manquants' })
    }
    const student = await prisma.student.create({
      data: { nom, prenom, dateNaiss, email, telephone, filiere, niveau, notes, userId: req.user.id }
    })
    res.json(student)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// PUT modifier un étudiant
app.put('/students/:id', async (req, res) => {
  try {
    const { nom, prenom, dateNaiss, email, telephone, filiere, niveau, notes } = req.body
    const student = await prisma.student.update({
      where: { id: parseInt(req.params.id) },
      data: { nom, prenom, dateNaiss, email, telephone, filiere, niveau, notes }
    })
    res.json(student)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// DELETE supprimer un étudiant
app.delete('/students/:id', async (req, res) => {
  try {
    await prisma.student.delete({
      where: { id: parseInt(req.params.id) }
    })
    res.json({ message: 'Étudiant supprimé' })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

const axios = require('axios')

app.post('/create-checkout', isAuthenticated, async (req, res) => {
  try {
    const response = await axios.post('https://pay.chargily.net/test/api/v2/checkouts', {
      amount: 2500,
      currency: 'dzd',
      success_url: 'http://localhost:3000/payment-success.html',
      failure_url: 'http://localhost:3000/payment.html',
      description: 'Abonnement EduManager Pro'
    }, {
      headers: {
        Authorization: `Bearer ${process.env.CHARGILY_SECRET_KEY}`,
        'Content-Type': 'application/json'
      }
    })
    res.json({ checkout_url: response.data.checkout_url })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// GET statistiques (seulement les étudiants de l'utilisateur connecté)
app.get('/stats', async (req, res) => {
  try {
    const students = await prisma.student.findMany({
      where: { userId: req.user.id }
    })
    const total = students.length

    const moyennes = students.map(s => {
      const notes = Object.values(s.notes || {}).filter(v => v !== null)
      return notes.length ? notes.reduce((a, b) => a + parseFloat(b), 0) / notes.length : 0
    })

    const moyenneGenerale = moyennes.length ? moyennes.reduce((a, b) => a + b, 0) / moyennes.length : 0
    const admis = moyennes.filter(m => m >= 10).length
    const ajournes = moyennes.filter(m => m < 10).length

    const parFiliere = students.reduce((acc, s) => {
      acc[s.filiere] = (acc[s.filiere] || 0) + 1
      return acc
    }, {})

    const parNiveau = students.reduce((acc, s) => {
      acc[s.niveau] = (acc[s.niveau] || 0) + 1
      return acc
    }, {})

    res.json({ total, moyenneGenerale: moyenneGenerale.toFixed(2), admis, ajournes, parFiliere, parNiveau })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

app.listen(3000, () => {
  console.log('Serveur démarré sur http://localhost:3000')
})