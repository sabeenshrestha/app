'use client'

export default function LogoutButton() {
  const handleLogout = async (e: React.MouseEvent) => {
    e.preventDefault()
    await fetch('/api/auth/logout', { method: 'POST' })
    // Force client-side cookie deletion for browsers that ignore server-side deletion
    document.cookie = 'photoapp_session=; Max-Age=0; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT;';
    window.location.href = '/login'
  }
  return (
    <a
      href="#"
      onClick={handleLogout}
      className="bg-red-500 text-white px-4 py-2 rounded font-semibold hover:bg-red-600 transition"
    >
      Logout
    </a>
  )
}
