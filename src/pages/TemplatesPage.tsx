import { useNavigate } from 'react-router-dom';
import { TemplateGallery } from '@/components/templates/TemplateGallery';
import { useSeo } from '@/hooks/useSeo';
import { PageHeader } from './PageHeader';

export function TemplatesPage() {
  useSeo({ title: 'QR Code Templates — 30+ Free Designs', description: 'Browse 30+ original QR code templates for restaurants, retail, events, payments and more. Apply one in a click — your content is kept.', path: '/templates' });
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 lg:px-6">
      <PageHeader title="Template library" description="Original, professionally styled designs. Previews are real QR codes generated from your current content. Applying a template keeps your content." />
      <TemplateGallery onApplied={() => navigate('/#generator')} />
    </div>
  );
}
