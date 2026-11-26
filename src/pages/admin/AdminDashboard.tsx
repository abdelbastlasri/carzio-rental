import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BookingRecord, ContactRecord } from '../../types';

export default function AdminDashboard() {
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [contacts, setContacts] = useState<ContactRecord[]>([]);

  useEffect(() => {
    const token = localStorage.getItem('admin_token');
    const headers = { Authorization: `Bearer ${token}` };

    const fetchBookings = async () => {
      try {
        const res = await fetch('/api/admin/bookings', { headers });
        if (res.ok) {
          const data = await res.json();
          setBookings(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        console.error('Failed to fetch bookings:', err);
      }
    };

    const fetchContacts = async () => {
      try {
        const res = await fetch('/api/admin/contacts', { headers });
        if (res.ok) {
          const data = await res.json();
          setContacts(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        console.error('Failed to fetch contacts:', err);
      }
    };

    fetchBookings();
    fetchContacts();
  }, []);

  const stats = {
    total: bookings.length,
    pending: bookings.filter(b => b.status === 'pending').length,
    confirmed: bookings.filter(b => b.status === 'confirmed').length,
    rejected: bookings.filter(b => b.status === 'rejected').length,
  };

  const cardClass = 'bg-zinc-900/80 backdrop-blur rounded-xl p-5 border border-white/5';

  return (
    <div className="max-w-6xl mx-auto">
      <h1 className="text-white font-heading text-2xl font-bold mb-6">Dashboard</h1>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className={cardClass}>
          <p className="text-gray-400 text-xs uppercase tracking-wider mb-1">Total</p>
          <p className="text-white text-3xl font-bold">{stats.total}</p>
        </div>
        <div className={cardClass}>
          <p className="text-amber-400 text-xs uppercase tracking-wider mb-1">Pending</p>
          <p className="text-amber-400 text-3xl font-bold">{stats.pending}</p>
        </div>
        <div className={cardClass}>
          <p className="text-green-400 text-xs uppercase tracking-wider mb-1">Confirmed</p>
          <p className="text-green-400 text-3xl font-bold">{stats.confirmed}</p>
        </div>
        <div className={cardClass}>
          <p className="text-red-400 text-xs uppercase tracking-wider mb-1">Rejected</p>
          <p className="text-red-400 text-3xl font-bold">{stats.rejected}</p>
        </div>
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        <Link to="/bookings" className={`${cardClass} hover:border-gold/30 transition flex items-center justify-between`}>
          <div>
            <p className="text-white font-heading font-semibold">Manage Bookings</p>
            <p className="text-gray-400 text-xs mt-1">View and update booking statuses</p>
          </div>
          <svg className="w-6 h-6 text-gold" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
        </Link>
        <Link to="/contacts" className={`${cardClass} hover:border-gold/30 transition flex items-center justify-between`}>
          <div>
            <p className="text-white font-heading font-semibold">Contact Messages</p>
            <p className="text-gray-400 text-xs mt-1">
              {contacts.length > 0 ? `${contacts.length} message${contacts.length === 1 ? '' : 's'} received` : 'Messages from the contact form'}
            </p>
          </div>
          <svg className="w-6 h-6 text-gold" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
        </Link>
        <Link to="/pricing" className={`${cardClass} hover:border-gold/30 transition flex items-center justify-between`}>
          <div>
            <p className="text-white font-heading font-semibold">Pricing Rules</p>
            <p className="text-gray-400 text-xs mt-1">Manage holiday pricing adjustments</p>
          </div>
          <svg className="w-6 h-6 text-gold" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </Link>
        <Link to="/content/cars" className={`${cardClass} hover:border-gold/30 transition flex items-center justify-between`}>
          <div>
            <p className="text-white font-heading font-semibold">Cars</p>
            <p className="text-gray-400 text-xs mt-1">Add, edit, hide or remove vehicles</p>
          </div>
          <svg className="w-6 h-6 text-gold" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0h8.25m-8.25 0H3.75m13.5 0a1.5 1.5 0 01-3 0m3 0h2.25M3.75 18.75h-.375a1.125 1.125 0 01-1.125-1.125v-3.375c0-.621.504-1.125 1.125-1.125h.375m14.25 5.625h.375a1.125 1.125 0 001.125-1.125v-3.375c0-.621-.504-1.125-1.125-1.125h-.375m-14.25 0l1.5-4.5a2.25 2.25 0 012.13-1.5h7.74a2.25 2.25 0 012.13 1.5l1.5 4.5m-14.25 0h14.25" />
          </svg>
        </Link>
        <Link to="/content/news" className={`${cardClass} hover:border-gold/30 transition flex items-center justify-between`}>
          <div>
            <p className="text-white font-heading font-semibold">News</p>
            <p className="text-gray-400 text-xs mt-1">Manage news articles in six languages</p>
          </div>
          <svg className="w-6 h-6 text-gold" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 7.5h1.5m-1.5 3h1.5m-7.5 3h7.5m-7.5 3h7.5m3-9h3.375c.621 0 1.125.504 1.125 1.125V18a2.25 2.25 0 01-2.25 2.25M16.5 7.5V18a2.25 2.25 0 002.25 2.25M16.5 7.5V4.875c0-.621-.504-1.125-1.125-1.125H4.125C3.504 3.75 3 4.254 3 4.875V18a2.25 2.25 0 002.25 2.25h13.5M6 7.5h3v3H6v-3z" />
          </svg>
        </Link>
        <Link to="/content/blog" className={`${cardClass} hover:border-gold/30 transition flex items-center justify-between`}>
          <div>
            <p className="text-white font-heading font-semibold">Blog</p>
            <p className="text-gray-400 text-xs mt-1">Write, translate and publish blog guides</p>
          </div>
          <svg className="w-6 h-6 text-gold" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
          </svg>
        </Link>
        <Link to="/login" className={`${cardClass} hover:border-gold/30 transition flex items-center justify-between`} onClick={(e) => { e.preventDefault(); localStorage.removeItem('admin_token'); window.location.href = '/login'; }}>
          <div>
            <p className="text-white font-heading font-semibold">Security</p>
            <p className="text-gray-400 text-xs mt-1">Change password or logout</p>
          </div>
          <svg className="w-6 h-6 text-gold" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        </Link>
      </div>
    </div>
  );
}
