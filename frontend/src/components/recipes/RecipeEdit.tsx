import {
	KeyboardEvent,
	PointerEvent,
	SubmitEvent,
	useEffect,
	useState
} from "react";
import { flushSync } from "react-dom";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import IconAction from "../common/IconAction";
import RestaurantMenuIcon from "@mui/icons-material/RestaurantMenu";
import AddIcon from "@mui/icons-material/Add";
import RemoveCircleIcon from "@mui/icons-material/RemoveCircle";
import DragIndicatorIcon from "@mui/icons-material/DragIndicator";
import SaveIcon from "@mui/icons-material/Save";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import RecipesApi from "../../api/RecipesApi";
import { RecipeIngredient } from "../../../../shared/model";
import { RecipeUnit } from "../../../../shared/constants";
import { unitLabel } from "./units";
import useGoBack from "../../hooks/useGoBack";

const DEFAULT_UNIT = "";

interface IngredientDraft {
	amount: string;
	unit: string;
	name: string;
}

const emptyIngredient: IngredientDraft = {
	amount: "",
	unit: DEFAULT_UNIT,
	name: ""
};

function insertAfter<T>(items: T[], index: number, item: T): T[] {
	return [...items.slice(0, index + 1), item, ...items.slice(index + 1)];
}

// On enter, adds a row after the one of the input and moves to it, instead of
// submitting the form.
function addRowOnEnter(
	event: KeyboardEvent<HTMLInputElement>,
	addRow: () => void
) {
	if (event.key !== "Enter") {
		return;
	}

	event.preventDefault();
	const row = event.currentTarget.parentElement;
	// Render the new row at once, so that it can be focused.
	flushSync(addRow);
	row?.nextElementSibling?.querySelector("input")?.focus();
}

export default function RecipeEdit() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const goBack = useGoBack();
	const { recipeId } = useParams();
	const [title, setTitle] = useState("");
	const [ingredients, setIngredients] = useState<IngredientDraft[]>([
		emptyIngredient
	]);
	const [steps, setSteps] = useState<string[]>([""]);
	const [dragIndex, setDragIndex] = useState<number | null>(null);
	const [loading, setLoading] = useState(Boolean(recipeId));
	const [error, setError] = useState(false);

	useEffect(() => {
		if (!recipeId) {
			return;
		}

		RecipesApi.getRecipe(recipeId)
			.then((recipe) => {
				setTitle(recipe.title);
				setIngredients(
					recipe.ingredients.length > 0
						? recipe.ingredients.map((i) => ({
								amount: i.amount,
								unit: i.unit || DEFAULT_UNIT,
								name: i.name
							}))
						: [emptyIngredient]
				);
				setSteps(recipe.steps.length > 0 ? recipe.steps : [""]);
				setLoading(false);
			})
			.catch(() => {
				setError(true);
				setLoading(false);
			});
	}, [recipeId]);

	const updateIngredient = (
		index: number,
		field: keyof IngredientDraft,
		value: string
	) => {
		setIngredients(
			ingredients.map((item, i) =>
				i === index ? { ...item, [field]: value } : item
			)
		);
	};

	const addIngredientOnEnter = (
		event: KeyboardEvent<HTMLInputElement>,
		index: number
	) => {
		addRowOnEnter(event, () => {
			setIngredients(insertAfter(ingredients, index, emptyIngredient));
		});
	};

	const moveStep = (from: number, to: number) => {
		setSteps((current) => {
			const next = [...current];
			const moved = next.splice(from, 1);

			next.splice(to, 0, ...moved);

			return next;
		});
	};

	const dragStep = (event: PointerEvent<SVGSVGElement>) => {
		if (dragIndex === null) {
			return;
		}

		const row = document
			.elementFromPoint(event.clientX, event.clientY)
			?.closest("[data-step-index]");

		if (!row) {
			return;
		}

		const target = Number(row.getAttribute("data-step-index"));

		if (target !== dragIndex) {
			moveStep(dragIndex, target);
			setDragIndex(target);
		}
	};

	const save = (event: SubmitEvent) => {
		event.preventDefault();

		const parsedIngredients: RecipeIngredient[] = ingredients
			.filter((i) => i.name.trim() !== "")
			.map((i) => ({
				amount: i.amount.trim(),
				unit: i.unit.trim(),
				name: i.name.trim()
			}));
		const recipe = {
			title: title.trim(),
			ingredients: parsedIngredients,
			steps: steps.map((s) => s.trim()).filter((s) => s !== "")
		};
		const request = recipeId
			? RecipesApi.updateRecipe(recipeId, recipe)
			: RecipesApi.createRecipe(recipe);

		request
			.then((saved) => {
				if (recipeId) {
					goBack(`/recipes/${saved.id}`);
					return;
				}
				// Back from the new recipe goes to the list, not to this form.
				Promise.resolve(
					navigate(`/recipes/${saved.id}`, { replace: true })
				).catch(console.log);
			})
			.catch(() => {
				setError(true);
			});
	};

	return (
		<section>
			<section className="header">
				<h2>
					<div className="left">
						<IconAction
							label={t("common.back")}
							onClick={() => {
								goBack(
									recipeId
										? `/recipes/${recipeId}`
										: "/recipes"
								);
							}}
						>
							<ChevronLeftIcon />
						</IconAction>
					</div>
					<div>
						<RestaurantMenuIcon />
						<span>
							{recipeId ? t("recipes.edit") : t("recipes.new")}
						</span>
					</div>
					<div className="right"></div>
				</h2>
			</section>
			<section className="content">
				<form className="grid" onSubmit={save}>
					{loading ? (
						<div className="loader-container">
							<div className="loader"></div>
						</div>
					) : (
						<>
							{error && (
								<div className="message error">
									{t("recipes.saveFailed")}
								</div>
							)}
							<input
								type="text"
								className="full-width margin-top margin-bottom margin-left margin-right"
								placeholder={t("recipes.name")}
								value={title}
								required
								onChange={(e) => {
									setTitle(e.target.value);
								}}
							/>
							<div className="grid-item full-width">
								<h3 className="centered underline">
									{t("recipes.ingredients")}
								</h3>
								{ingredients.map((ingredient, i) => (
									<div
										key={i}
										style={{
											display: "flex",
											alignItems: "center",
											padding: "var(--spacing)"
										}}
									>
										<input
											type="text"
											placeholder={t("recipes.amount")}
											value={ingredient.amount}
											onKeyDown={(e) => {
												addIngredientOnEnter(e, i);
											}}
											onChange={(e) => {
												updateIngredient(
													i,
													"amount",
													e.target.value
												);
											}}
											style={{
												marginRight: "var(--spacing)",
												width: "100px"
											}}
										/>
										<Select
											size="small"
											displayEmpty
											value={ingredient.unit}
											sx={{
												"& .MuiSelect-select": {
													margin: 0,
													minWidth: 0,
													backgroundColor:
														"#fff !important",
													color: "#000 !important"
												},
												"& .MuiSelect-icon": {
													color: "#000"
												}
											}}
											onChange={(e) => {
												updateIngredient(
													i,
													"unit",
													e.target.value
												);
											}}
											style={{
												marginRight: "var(--spacing)",
												width: "100px"
											}}
										>
											<MenuItem value={DEFAULT_UNIT}>
												-
											</MenuItem>
											{Object.values(RecipeUnit).map(
												(unit) => (
													<MenuItem
														key={unit}
														value={unit}
													>
														{unitLabel(unit, t)}
													</MenuItem>
												)
											)}
										</Select>
										<input
											type="text"
											placeholder={t(
												"recipes.ingredient"
											)}
											value={ingredient.name}
											onKeyDown={(e) => {
												addIngredientOnEnter(e, i);
											}}
											onChange={(e) => {
												updateIngredient(
													i,
													"name",
													e.target.value
												);
											}}
											style={{
												marginRight: "var(--spacing)",
												flexGrow: 1,
												minWidth: 0
											}}
										/>
										<RemoveCircleIcon
											className="danger clickable"
											style={{ verticalAlign: "middle" }}
											onClick={() => {
												setIngredients(
													ingredients.filter(
														(_, j) => j !== i
													)
												);
											}}
										/>
									</div>
								))}
								<button
									type="button"
									onClick={() => {
										setIngredients([
											...ingredients,
											emptyIngredient
										]);
									}}
								>
									<AddIcon />
									<span>{t("recipes.addIngredient")}</span>
								</button>
							</div>
							<div className="grid-item full-width">
								<h3 className="centered underline">
									{t("recipes.steps")}
								</h3>
								{steps.map((step, i) => (
									<div
										key={i}
										data-step-index={i}
										className={
											dragIndex === i ? "dragging" : ""
										}
										style={{
											display: "flex",
											alignItems: "center",
											padding: "var(--spacing)"
										}}
									>
										<DragIndicatorIcon
											className="clickable"
											onPointerDown={(e) => {
												e.currentTarget.setPointerCapture(
													e.pointerId
												);
												setDragIndex(i);
											}}
											onPointerMove={dragStep}
											onPointerUp={() => {
												setDragIndex(null);
											}}
											onPointerCancel={() => {
												setDragIndex(null);
											}}
											style={{
												marginRight: "var(--spacing)"
											}}
										/>
										<input
											type="text"
											placeholder={t("recipes.step")}
											value={step}
											onKeyDown={(e) => {
												addRowOnEnter(e, () => {
													setSteps(
														insertAfter(
															steps,
															i,
															""
														)
													);
												});
											}}
											onChange={(e) => {
												setSteps(
													steps.map((s, j) =>
														j === i
															? e.target.value
															: s
													)
												);
											}}
											style={{
												marginRight: "var(--spacing)",
												flexGrow: 1,
												minWidth: 0
											}}
										/>
										<RemoveCircleIcon
											className="danger clickable"
											onClick={() => {
												setSteps(
													steps.filter(
														(_, j) => j !== i
													)
												);
											}}
										/>
									</div>
								))}
								<button
									type="button"
									onClick={() => {
										setSteps([...steps, ""]);
									}}
								>
									<AddIcon />
									<span>{t("recipes.addStep")}</span>
								</button>
							</div>
							<div className="buttons full-width">
								<button type="submit">
									<SaveIcon />
									<span>{t("common.save")}</span>
								</button>
							</div>
						</>
					)}
				</form>
			</section>
		</section>
	);
}
