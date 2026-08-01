const fs = require('fs');
let code = fs.readFileSync('src/pages/Permissions/index.tsx', 'utf8');

const stateVars = `
  const [roleModal, setRoleModal] = useState<Role | "new" | null>(null);
  const [assignModal, setAssignModal] = useState<boolean>(false);
  const [manageRoleAssignments, setManageRoleAssignments] = useState<string | null>(null);

  const getAvatarData = (a: Assignment) => {
    if (a.targetType === "user") {
      const u = members.find((m) => m.userId === a.targetId);
      return { avatar: u?.avatar || "", name: u?.username || "Unknown" };
    }
    const dr = discordRoles.find((r) => r.id === a.targetId);
    return { avatar: "", name: dr?.name || "Role" };
  };
`;

code = code.replace(/const allowedScopes = useMemo/, stateVars + '\n  const allowedScopes = useMemo');
fs.writeFileSync('src/pages/Permissions/index.tsx', code);
