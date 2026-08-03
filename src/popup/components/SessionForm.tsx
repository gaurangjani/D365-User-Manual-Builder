import { useState } from "react";
import type { SystemType } from "../../models/types";

interface SessionFormProps {
  onCreate: (input: {
    title: string;
    processName: string;
    systemType: SystemType;
    environmentName: string;
  }) => Promise<void>;
}

export const SessionForm = ({ onCreate }: SessionFormProps): JSX.Element => {
  const [title, setTitle] = useState("");
  const [processName, setProcessName] = useState("");
  const [systemType, setSystemType] = useState<SystemType>("D365_FINANCE");
  const [environmentName, setEnvironmentName] = useState("");

  const create = async (): Promise<void> => {
    await onCreate({ title, processName, systemType, environmentName });
    setTitle("");
    setProcessName("");
    setEnvironmentName("");
  };

  return (
    <div className="card">
      <h3>New recording session</h3>
      <div className="row">
        <div>
          <label>Title</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Invoice posting" />
        </div>
        <div>
          <label>Process name</label>
          <input
            value={processName}
            onChange={(e) => setProcessName(e.target.value)}
            placeholder="Post sales invoice"
          />
        </div>
        <div>
          <label>System type</label>
          <select value={systemType} onChange={(e) => setSystemType(e.target.value as SystemType)}>
            <option value="D365_FINANCE">D365 Finance</option>
            <option value="D365_CE">D365 CE / Model-driven</option>
            <option value="UNKNOWN">Unknown</option>
          </select>
        </div>
        <div>
          <label>Environment name</label>
          <input
            value={environmentName}
            onChange={(e) => setEnvironmentName(e.target.value)}
            placeholder="UAT, Production, Sandbox"
          />
        </div>
      </div>
      <div style={{ marginTop: 8 }}>
        <button onClick={create} disabled={!title.trim()}>
          Create session
        </button>
      </div>
    </div>
  );
};
