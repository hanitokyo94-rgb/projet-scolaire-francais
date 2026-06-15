
import fs from "fs";
import path from "path";
import { type Project, type Message, type InsertProject, type InsertMessage } from "../../shared/schema.js";

export interface IStorage {
  getViews(): Promise<any[]>;
  createView(view: any): Promise<any>;
  createProject(project: InsertProject): Promise<Project>;
  getProject(id: number): Promise<Project | undefined>;
  getUserProjects(userId: string): Promise<Project[]>;
  updateProject(id: number, update: Partial<Project>): Promise<Project>;
  createMessage(message: InsertMessage): Promise<Message>;
  getProjectMessages(projectId: number): Promise<Message[]>;
}

export class FileStorage implements IStorage {
  private projectsDir = path.join(process.cwd(), "AGENTBOTSDS");

  constructor() {
    if (!fs.existsSync(this.projectsDir)) {
      fs.mkdirSync(this.projectsDir, { recursive: true });
    }
  }

  private getProjectFile(id: number) {
    return path.join(this.projectsDir, `project_${id}.json`);
  }

  private getMessagesFile(projectId: number) {
    return path.join(this.projectsDir, `messages_${projectId}.json`);
  }

  async getViews(): Promise<any[]> { return []; }
  async createView(view: any): Promise<any> { return view; }

  async createProject(insertProject: InsertProject): Promise<Project> {
    const id = Date.now();
    const project: Project = {
      id,
      name: insertProject.name,
      description: insertProject.description || null,
      userId: insertProject.userId,
      status: insertProject.status || "creating",
      files: insertProject.files || [],
      createdAt: new Date(),
    };
    
    try {
      // Create project directory
      const projectDir = path.join(this.projectsDir, `project_${id}`);
      if (!fs.existsSync(projectDir)) {
        fs.mkdirSync(projectDir, { recursive: true });
      }
      
      fs.writeFileSync(this.getProjectFile(id), JSON.stringify(project, null, 2));
      return project;
    } catch (err) {
      console.error("Error writing project file:", err);
      throw new Error("Failed to save project data");
    }
  }

  async getProject(id: number): Promise<Project | undefined> {
    const file = this.getProjectFile(id);
    if (!fs.existsSync(file)) return undefined;
    return JSON.parse(fs.readFileSync(file, "utf8"));
  }

  async getUserProjects(userId: string): Promise<Project[]> {
    const files = fs.readdirSync(this.projectsDir);
    const projects: Project[] = [];
    console.log(`Searching projects for userId: ${userId} in ${this.projectsDir}`);
    for (const file of files) {
      if (file.startsWith("project_") && file.endsWith(".json")) {
        try {
          const project = JSON.parse(fs.readFileSync(path.join(this.projectsDir, file), "utf8"));
          if (String(project.userId) === String(userId)) projects.push(project);
        } catch (e) {
          console.error(`Error reading project file ${file}:`, e);
        }
      }
    }
    return projects.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async updateProject(id: number, update: Partial<Project>): Promise<Project> {
    const project = await this.getProject(id);
    if (!project) throw new Error("Project not found");
    const updated = { ...project, ...update };
    fs.writeFileSync(this.getProjectFile(id), JSON.stringify(updated, null, 2));
    return updated;
  }

  async createMessage(insertMessage: InsertMessage): Promise<Message> {
    const projectId = insertMessage.projectId;
    const file = this.getMessagesFile(projectId);
    const messages: Message[] = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : [];
    const id = Date.now();
    const message: Message = {
      id,
      projectId: insertMessage.projectId,
      role: insertMessage.role,
      content: insertMessage.content,
      type: insertMessage.type || "text",
      createdAt: new Date(),
    };
    messages.push(message);
    fs.writeFileSync(file, JSON.stringify(messages, null, 2));
    return message;
  }

  async getProjectMessages(projectId: number): Promise<Message[]> {
    const file = this.getMessagesFile(projectId);
    if (!fs.existsSync(file)) return [];
    return JSON.parse(fs.readFileSync(file, "utf8"));
  }

  async getProjectsByUserId(userId: string): Promise<Project[]> {
    return this.getUserProjects(userId);
  }
}

export const storage = new FileStorage();
