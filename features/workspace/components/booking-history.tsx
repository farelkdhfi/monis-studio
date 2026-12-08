'use client';
import { useEffect, useState } from 'react';
import { Modal } from './modal';
import { Icon } from './icon';
import { formatPrice } from '../lib/setup';
import type { Booking } from '../lib/rental';
export function BookingHistory({onClose,onOpen}:{onClose:()=>void;onOpen:(booking:Booking)=>void}){
 const [bookings,setBookings]=useState<Booking[]>([]),[ready,setReady]=useState(false);
 useEffect(()=>{try{const value:unknown=JSON.parse(localStorage.getItem('monis-demo-bookings')??'[]');if(Array.isArray(value))setBookings(value.filter(b=>b&&typeof b.reference==='string'&&typeof b.total==='number'&&b.details&&Array.isArray(b.lines)));}catch{/* Unavailable browser storage */}setReady(true);},[]);
 return <Modal titleId="history-title" onClose={onClose}><div className="checkout-header"><span className="small-label">YOUR STUDIO JOURNEY</span><h2 id="history-title">My bookings.</h2><p>Demo rentals saved on this device. No actual orders have been placed.</p></div><div className="booking-history-list">{!ready?<p role="status">Loading bookings…</p>:bookings.length===0?<div className="booking-empty"><Icon name="bag" width="32" height="32"/><strong>No bookings yet.</strong><p>Design your workspace and complete the rental flow to see it here.</p><button className="primary-button" onClick={onClose}>Back to studio <Icon name="arrow-right"/></button></div>:bookings.map(b=><button key={b.reference} className="booking-history-item" onClick={()=>onOpen(b)}><span className="booking-history-icon"><Icon name="check"/></span><span><strong>{b.reference}</strong><small>{b.details.start} · {b.count} items</small><small>Demo confirmed</small></span><span className="history-price">{formatPrice(b.total)} <Icon name="chevron-right" width="16"/></span></button>)}</div></Modal>;
}
