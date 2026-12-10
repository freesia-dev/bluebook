import React from 'react';
import { useNavigate } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { FormMapPolis } from '@/components/arsip/FormMapPolis';
import { ArrowLeft } from 'lucide-react';

/** Map polis baru di luar sortir (memilih laci sendiri). */
const PolisBaruPage: React.FC = () => {
  const navigate = useNavigate();
  return (
    <MainLayout>
      <button type="button" onClick={() => navigate('/arsip/polis')} className="text-sm text-muted-foreground flex items-center gap-1 mb-2 hover:text-foreground">
        <ArrowLeft className="w-4 h-4" /> Polis asuransi
      </button>
      <PageHeader title="Map polis baru" description="Satu kiriman dari asuransi = satu map. Foto daftar kirimannya, cek hasil cocoknya, lalu simpan sekaligus." />
      <FormMapPolis onSimpan={(id) => navigate(`/arsip/polis?map=${id}`)} />
    </MainLayout>
  );
};

export default PolisBaruPage;
