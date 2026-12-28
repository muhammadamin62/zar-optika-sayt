import type { Metadata } from 'next'
import { MyOrders } from '@/components/MyOrders.tsx'
import { getT } from '@/lib/til-server.ts'

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())('Buyurtmam'), robots: { index: false } })

export default async function MyOrdersPage() {
  return <div className="wrap"><h1 className="page-title">{(await getT())('Buyurtmam qayerda?')}</h1><MyOrders /></div>
}
