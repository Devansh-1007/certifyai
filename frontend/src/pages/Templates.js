import { useEffect, useState } from "react";
import api from "../api/client";
import { confirmAction, errorMessage, showError } from "../api/errors";
import Alert from "../components/Alert";
import TemplateArt from "../components/TemplateArt";
import { Badge, ButtonLink, Loading, PageHead, TextButton, actionCls } from "../components/ui";
import { Link } from "react-router-dom";
import classic from "../templates/classicAchievement.json";
import { SAMPLE } from "../templates/sample";
import { formatDay } from "../utils/dates";

const Card = ({ template, name, children, note }) => (
  <article className="min-w-0">
    <div className="grid aspect-[1600/1130] place-items-center overflow-hidden rounded-lg border border-line bg-soft">
      <TemplateArt template={template} data={SAMPLE} label={`${name} template`} className="max-h-full" />
    </div>
    <h2 className="mt-3 break-words text-[17px] font-bold leading-tight">{name}</h2>
    <div className="mt-0.5 text-mute">{note}</div>
    <div className="flex gap-6">
      <Link to="/generate-certificate" state={{ template: name }} className={actionCls()}>Use</Link>
      {children}
    </div>
  </article>
);

const Templates = () => {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = () => {
    api
      .get("/templates")
      .then(({ data }) => {
        setTemplates(data.TEMPLATES || []);
        setError(null);
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const remove = async (name) => {
    const ok = await confirmAction({
      title: "Delete template?",
      text: `"${name}" will be removed. Certificates already issued with it stay as they are.`,
      button: "Delete",
      danger: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/templates/${encodeURIComponent(name)}`);
      load();
    } catch (err) {
      showError(err, "Delete failed");
    }
  };

  return (
    <>
      <PageHead title="Templates" action={<ButtonLink to="/designer">New template</ButtonLink>}>
        Designs you can issue certificates with.
      </PageHead>
      {error && <Alert title="Couldn’t load your templates">{error}</Alert>}
      {loading ? (
        <Loading />
      ) : (
        <div className="grid gap-x-7 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          <Card template={classic} name={classic.name} note={<Badge>Built in</Badge>} />
          {templates.map((t) => (
            <Card key={t.TEMPLATE_NAME} template={t.TEMPLATE} name={t.TEMPLATE_NAME} note={`Updated ${formatDay(t.UPDATED_ON)}`}>
              <TextButton tone="bad" onClick={() => remove(t.TEMPLATE_NAME)}>Delete</TextButton>
            </Card>
          ))}
        </div>
      )}
    </>
  );
};

export default Templates;
