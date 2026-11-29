import { Injectable } from '@nestjs/common';

export interface Order {
  id: string;
  status: 'processing' | 'shipped' | 'delivered' | 'cancelled';
  items: string[];
  total: number;
  createdAt: string;
  deliveredAt: string | null;
}

// Замість бази даних - кілька замовлень у памʼяті.
const ORDERS: Order[] = [
  {
    id: '10234',
    status: 'shipped',
    items: ['Когтеточка «Башта», 90 см'],
    total: 1450,
    createdAt: '2026-11-20',
    deliveredAt: null,
  },
  {
    id: '10235',
    status: 'delivered',
    items: ['Корм сухий для котів 10 кг', 'Миска керамічна'],
    total: 2380,
    createdAt: '2026-11-02',
    deliveredAt: '2026-11-05',
  },
  {
    id: '10236',
    status: 'processing',
    items: ['Лежанка «Хмаринка»'],
    total: 890,
    createdAt: '2026-11-27',
    deliveredAt: null,
  },
];

@Injectable()
export class OrdersService {
  findById(id: string): Order | null {
    return ORDERS.find((order) => order.id === id) ?? null;
  }
}
