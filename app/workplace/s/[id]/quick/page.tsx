import WorkplaceWorkspace from '../../../WorkplaceWorkspace';

export default async function WorkplaceScenarioQuickPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <WorkplaceWorkspace initialRoute="quickprep" initialScenarioId={decodeURIComponent(id)} />;
}
