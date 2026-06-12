import { Router } from 'express'

const router = Router()

router.get('/me', (req, res) => {
  res.json({
    success: true,
    data: {
      id: 'admin-001',
      name: '系统管理员',
      role: 'admin'
    }
  })
})

export default router
